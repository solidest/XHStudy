/**
 * 离线导入：读取 docs/data/out/{year}.json（parse_builds.py 产物）→ 写入 bank.db。
 * 用法：bun run db:import（经 tsx → Node，better-sqlite3 在 Bun 下不稳）。
 * 幂等：先清空 questions/figures/question_groups（及其关联表），再整批插入。
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { eq, and, isNull, sql } from 'drizzle-orm'
import { getBankDb, getBankRaw } from '../../server/db/client'
import {
  questions,
  figures,
  questionGroups,
  questionTags,
  questionPoints,
  examPoints,
  knowledgeNodes,
  nodeAliases,
  tutorials,
} from '../../server/db/schema.bank'
import { computeFacts, validateYearScoreTotals } from '../../server/services/stats'
import { buildFtsContent } from '../../server/utils/fts'

const OUT_DIR = resolve(process.cwd(), 'docs/data/out')

interface JsonQuestion {
  question_id: string
  year: number
  paper_type: string
  main_question_no: number
  sub_question_no: string | null
  question_type: string
  score: number | null
  stem: string
  options_json: string | null
  answer: string | null
  analysis: string | null
  pitfall: string | null
  is_open: number
  rubric: string | null
  ability_level: string | null
  scene_theme: string | null
  region_scope: string | null
  region_name: string | null
  figure_type: string | null
  figure_missing: number
  source_ref: string | null
  difficulty_manual: string | null
  difficulty_system: number | null
  difficulty_calc_at: string | null
}

interface JsonFigure {
  figure_id: string
  question_id: string
  path: string
  width: number | null
  height: number | null
  caption: string | null
}

interface JsonGroup {
  group_id: string
  year: number
  material: string
  member_ids_json: string
}

interface JsonPaper {
  year: number
  paper_type: string
  questions: JsonQuestion[]
  figures: JsonFigure[]
  question_groups: JsonGroup[]
}

interface JsonNode {
  node_code: string
  name: string
  level: number
  parent_code: string | null
  module_code: string
  description: string | null
  sort: number | null
  is_taggable: number
}

function readPapers(): JsonPaper[] {
  const files = readdirSync(OUT_DIR).filter((f) => /^\d{4}\.json$/.test(f)).sort()
  return files.map((f) => JSON.parse(readFileSync(join(OUT_DIR, f), 'utf-8')) as JsonPaper)
}

interface JsonTag {
  question_id: string
  node_code: string
  role: 'primary' | 'secondary'
  scope: 'point' | 'theme' | null
  kb_version: string
  tagged_by: string | null
  tagged_at: string | null
}

function readNodes(): JsonNode[] {
  const raw = JSON.parse(readFileSync(join(OUT_DIR, 'knowledge_nodes.json'), 'utf-8'))
  return (raw.nodes ?? []) as JsonNode[]
}

function readTags(): JsonTag[] {
  try {
    const raw = JSON.parse(readFileSync(join(OUT_DIR, 'question_tags.json'), 'utf-8'))
    return (raw.tags ?? []) as JsonTag[]
  } catch {
    return []
  }
}

interface JsonExamPoint {
  point_code: string
  name: string
  module_code: string
  parent_code: string | null
  description: string | null
}

interface JsonQuestionPoint {
  question_id: string
  point_code: string
}

interface JsonQuestionField {
  ability_level: '识记' | '理解' | '应用' | '评价' | null
  difficulty_manual: '易' | '中' | '难' | null
  region_scope: '中国' | '世界' | '北京本地' | null
  region_name: string | null
  figure_type: '区域图' | '等值线' | '剖面' | '统计图' | '框图' | '景观照片' | null
  scene_theme: string | null
  rubric: string | null
}

function readExamPoints(): JsonExamPoint[] {
  try {
    const raw = JSON.parse(readFileSync(join(OUT_DIR, 'exam_points.json'), 'utf-8'))
    return (raw.points ?? []) as JsonExamPoint[]
  } catch {
    return []
  }
}

function readQuestionPoints(): JsonQuestionPoint[] {
  try {
    const raw = JSON.parse(readFileSync(join(OUT_DIR, 'question_points.json'), 'utf-8'))
    return (raw.links ?? []) as JsonQuestionPoint[]
  } catch {
    return []
  }
}

function readQuestionFields(): Record<string, JsonQuestionField> {
  try {
    const raw = JSON.parse(readFileSync(join(OUT_DIR, 'question_fields.json'), 'utf-8'))
    return (raw.fields ?? {}) as Record<string, JsonQuestionField>
  } catch {
    return {}
  }
}

/** 卷面总分（文综/等级考地理部分均约 100 分） */
const EXPECTED_TOTALS: Record<number, number> = Object.fromEntries(
  Array.from({ length: 12 }, (_, i) => [2014 + i, 100]),
)

/**
 * 入库校验（阻断式，CLAUDE.md 6.1）：无未打标、primary 唯一、secondary 0—2、
 * 主次互斥、主节点分值合计 == 卷面总分。任一不符抛错。
 */
function validateBank(): void {
  const db = getBankDb()
  const problems: string[] = []

  // 1. 无未打标（每题恰 1 个 primary）
  const unTagged = db
    .select({ questionId: questions.questionId })
    .from(questions)
    .leftJoin(
      questionTags,
      and(eq(questionTags.questionId, questions.questionId), eq(questionTags.role, 'primary')),
    )
    .where(isNull(questionTags.nodeCode))
    .all()
  if (unTagged.length) problems.push(`未打标题 ${unTagged.length} 个（如 ${unTagged[0]!.questionId}）`)

  // 2. primary 唯一、secondary 0—2、主次互斥
  const roleCounts = db
    .select({ questionId: questionTags.questionId, role: questionTags.role, n: sql<number>`count(*)` })
    .from(questionTags)
    .groupBy(questionTags.questionId, questionTags.role)
    .all()
  for (const t of roleCounts) {
    if (t.role === 'primary' && t.n !== 1) problems.push(`${t.questionId} primary 数量 ${t.n} ≠ 1`)
    if (t.role === 'secondary' && t.n > 2) problems.push(`${t.questionId} secondary 数量 ${t.n} > 2`)
  }
  const dup = db
    .select({ questionId: questionTags.questionId, nodeCode: questionTags.nodeCode, n: sql<number>`count(*)` })
    .from(questionTags)
    .groupBy(questionTags.questionId, questionTags.nodeCode)
    .having(sql`count(*) > 1`)
    .all()
  if (dup.length) problems.push(`主次互斥违规 ${dup.length} 处`)

  // 3. 校验红线：主节点分值合计 == 卷面总分
  const facts = computeFacts({})
  for (const c of validateYearScoreTotals(facts, EXPECTED_TOTALS)) {
    if (!c.ok) {
      problems.push(
        `${c.year} 主节点分值合计 ${c.actualTotal} ≠ 期望 ${c.expectedTotal ?? '未知年份'}`,
      )
    }
  }

  // 4. module_code 与 node_code 首段一致（冗余字段防漂移）
  for (const n of db.select().from(knowledgeNodes).all()) {
    const first = n.nodeCode.split('.')[0]
    if (n.moduleCode !== first) {
      problems.push(`节点 ${n.nodeCode} module_code=${n.moduleCode} ≠ 首段 ${first}`)
    }
  }

  if (problems.length) {
    throw new Error('[validate] 入库校验阻断（不符禁止入库）：\n  - ' + problems.join('\n  - '))
  }
  console.log('[validate] 校验红线通过：无未打标、主次合规、逐年分值合计 == 100')
}

/** 重建 FTS5 全文索引（中文按字切分） */
function populateFts(): void {
  const raw = getBankRaw()
  raw.exec('CREATE VIRTUAL TABLE IF NOT EXISTS questions_fts USING fts5(question_id UNINDEXED, content)')
  raw.prepare('DELETE FROM questions_fts').run()
  const rows = raw.prepare('SELECT question_id, stem, options_json, answer, analysis, pitfall FROM questions').all() as {
    question_id: string
    stem: string
    options_json: string | null
    answer: string | null
    analysis: string | null
    pitfall: string | null
  }[]
  const insert = raw.prepare('INSERT INTO questions_fts(question_id, content) VALUES (?, ?)')
  const populate = raw.transaction((list: typeof rows) => {
    for (const q of list) {
      insert.run(q.question_id, buildFtsContent(q))
    }
  })
  populate(rows)
  console.log(`[fts] FTS5 索引已重建（${rows.length} 题）`)
}

function main() {
  const db = getBankDb()
  const papers = readPapers()
  const nodes = readNodes()
  const tags = readTags()
  const points = readExamPoints()
  const qpoints = readQuestionPoints()
  const qfields = readQuestionFields()
  let qTotal = 0
  let fTotal = 0
  let gTotal = 0
  let nTotal = 0
  let tTotal = 0
  let pTotal = 0
  let qpTotal = 0

  db.transaction((tx) => {
    // 清空（顺序：先子后父；含所有指向 knowledge_nodes/questions 的外键子表）
    tx.delete(questionPoints).run()
    tx.delete(questionTags).run()
    tx.delete(figures).run()
    tx.delete(questionGroups).run()
    tx.delete(questions).run()
    tx.delete(examPoints).run()
    tx.delete(nodeAliases).run()
    tx.delete(tutorials).run()
    tx.delete(knowledgeNodes).run()

    for (const n of nodes) {
      tx.insert(knowledgeNodes).values({
        nodeCode: n.node_code,
        name: n.name,
        level: n.level,
        parentCode: n.parent_code,
        moduleCode: n.module_code,
        description: n.description,
        sort: n.sort ?? 0,
        isTaggable: n.is_taggable,
      }).run()
      nTotal++
    }

    for (const ep of points) {
      tx.insert(examPoints).values({
        pointCode: ep.point_code,
        name: ep.name,
        moduleCode: ep.module_code,
        parentCode: ep.parent_code,
        description: ep.description,
      }).run()
      pTotal++
    }

    for (const p of papers) {
      for (const q of p.questions) {
        const fld = qfields[q.question_id]
        tx.insert(questions).values({
          questionId: q.question_id,
          year: q.year,
          paperType: q.paper_type as '文综' | '等级考',
          mainQuestionNo: q.main_question_no,
          subQuestionNo: q.sub_question_no,
          questionType: q.question_type as '单选' | '填空' | '简答' | '论述' | '作图',
          score: q.score ?? 0,
          stem: q.stem,
          optionsJson: q.options_json,
          answer: q.answer,
          analysis: q.analysis,
          pitfall: q.pitfall,
          isOpen: q.is_open,
          rubric: fld?.rubric ?? q.rubric,
          abilityLevel: (fld?.ability_level ?? q.ability_level) as '识记' | '理解' | '应用' | '评价' | null,
          sceneTheme: fld?.scene_theme ?? q.scene_theme,
          regionScope: (fld?.region_scope ?? q.region_scope) as '中国' | '世界' | '北京本地' | null,
          regionName: fld?.region_name ?? q.region_name,
          figureType: (fld?.figure_type ?? q.figure_type) as '区域图' | '等值线' | '剖面' | '统计图' | '框图' | '景观照片' | null,
          figureMissing: q.figure_missing,
          sourceRef: q.source_ref,
          difficultyManual: (fld?.difficulty_manual ?? q.difficulty_manual) as '易' | '中' | '难' | null,
          difficultySystem: q.difficulty_system,
          difficultyCalcAt: q.difficulty_calc_at,
        }).run()
        qTotal++
      }
      for (const f of p.figures) {
        tx.insert(figures).values({
          figureId: f.figure_id,
          questionId: f.question_id,
          path: f.path,
          width: f.width,
          height: f.height,
          caption: f.caption,
        }).run()
        fTotal++
      }
      for (const g of p.question_groups) {
        tx.insert(questionGroups).values({
          groupId: g.group_id,
          year: g.year,
          material: g.material,
          memberIds: g.member_ids_json,
        }).run()
        gTotal++
      }
    }

    for (const t of tags) {
      tx.insert(questionTags).values({
        questionId: t.question_id,
        nodeCode: t.node_code,
        role: t.role,
        scope: t.scope,
        kbVersion: t.kb_version,
        taggedBy: t.tagged_by,
        taggedAt: t.tagged_at,
      }).run()
      tTotal++
    }

    for (const qp of qpoints) {
      tx.insert(questionPoints).values({
        questionId: qp.question_id,
        pointCode: qp.point_code,
      }).run()
      qpTotal++
    }
  })

  // 入库校验（阻断式）
  validateBank()

  // FTS5 全文索引（中文按字切分）
  populateFts()

  console.log(`[import] 完成：${nTotal} 节点 / ${pTotal} 考点 / ${papers.length} 套卷 / ${qTotal} 题 / ${fTotal} 图 / ${gTotal} 题组 / ${tTotal} 标签 / ${qpTotal} 题考点 → data/bank.db`)
}

main()
