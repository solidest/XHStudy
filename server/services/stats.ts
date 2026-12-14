/**
 * 统计口径唯一实现（CLAUDE.md 最高优先级红线）。
 * 所有「分值/题数/占比」聚合只经本文件，产出 NodeQuestionYearFact[]；
 * 六类热力图、矩阵、覆盖度、趋势全部从它派生，禁止在别处另写聚合。
 *
 * M1：computeFacts 读真实 bank.db 产出事实表；validateYearScoreTotals 校验红线。
 */
import { eq, and, sql, inArray } from 'drizzle-orm'
import { getBankDb, getUserDb } from '../db/client'
import { questions, questionTags, questionGroups, knowledgeNodes, examPoints, questionPoints, tutorials } from '../db/schema.bank'
import { answers } from '../db/schema.user'
import type { NodeQuestionYearFact, PaperType, ModuleCode, FigureType } from '#shared/types'

export interface StatsFilters {
  /** 年份区间（含边界） */
  years?: number[]
  paperTypes?: PaperType[]
  moduleCodes?: ModuleCode[]
  figureTypes?: FigureType[]
}

/** 六类热力图（详细设计 §2.1） */
export type HeatmapType =
  | 'node-year' // 体系节点 × 年份
  | 'theme-year' // 二级主题 × 年份
  | 'point-year' // 考点 × 年份
  | 'point-type' // 考点 × 题型
  | 'figure-year' // 图像类型 × 年份
  | 'module-weight' // 模块 × 分值权重（年份区间，占比口径）

export const HEATMAP_TYPES: HeatmapType[] = [
  'node-year',
  'theme-year',
  'point-year',
  'point-type',
  'figure-year',
  'module-weight',
]

/**
 * 产出节点—题—年事实表（读真实 bank.db）。
 * 规则（CLAUDE.md 统计口径）：
 * - 分值/题数只归属 primary 主节点，一题一计；secondary 不进分值。
 * - 共现按题组：主+次节点都参与，同一 group_id 内两节点同现计 1 次。
 */
interface PrimaryRow {
  questionId: string
  year: number
  paperType: PaperType
  score: number
  nodeCode: string
}

interface TagRow {
  questionId: string
  nodeCode: string
}

interface GroupRow {
  year: number | null
  memberIds: string | null
}

/**
 * 纯聚合：产出节点—题—年事实表（可脱离 DB 单测，供黄金标注集快照比对）。
 * 规则（CLAUDE.md 统计口径）：
 * - 分值/题数只归属 primary 主节点，一题一计；secondary 不进分值。
 * - 共现按题组：主+次节点都参与，同一 group_id 内两节点同现计 1 次。
 */
export function aggregateFacts(
  primaryRows: PrimaryRow[],
  allTags: TagRow[],
  groups: GroupRow[],
  filters: StatsFilters = {},
): NodeQuestionYearFact[] {
  const { years, paperTypes, moduleCodes } = filters
  const filtered = primaryRows.filter((r) => {
    if (years && years.length && !years.includes(r.year)) return false
    if (paperTypes && paperTypes.length && !paperTypes.includes(r.paperType)) return false
    if (moduleCodes && moduleCodes.length && !moduleCodes.includes(r.nodeCode.split('.')[0] as ModuleCode)) return false
    return true
  })

  const factMap = new Map<string, NodeQuestionYearFact>()
  for (const r of filtered) {
    const key = `${r.nodeCode}|${r.year}`
    const f = factMap.get(key) ?? { node_code: r.nodeCode, year: r.year, primary_score: 0, primary_count: 0, coccur_set: [] }
    f.primary_score += r.score
    f.primary_count += 1
    factMap.set(key, f)
  }

  const tagByQuestion = new Map<string, string[]>()
  for (const t of allTags) {
    const arr = tagByQuestion.get(t.questionId) ?? []
    arr.push(t.nodeCode)
    tagByQuestion.set(t.questionId, arr)
  }
  for (const g of groups) {
    let memberIds: string[]
    try {
      memberIds = JSON.parse(g.memberIds ?? '[]') as string[]
    } catch {
      continue
    }
    if (years && years.length && !years.includes(g.year ?? 0)) continue
    const nodeSet = new Set<string>()
    for (const qid of memberIds) {
      for (const nc of tagByQuestion.get(qid) ?? []) nodeSet.add(nc)
    }
    const nodes = [...nodeSet]
    for (const nc of nodes) {
      if (moduleCodes && moduleCodes.length && !moduleCodes.includes(nc.split('.')[0] as ModuleCode)) continue
      const key = `${nc}|${g.year}`
      const fact = factMap.get(key) ?? { node_code: nc, year: g.year ?? 0, primary_score: 0, primary_count: 0, coccur_set: [] }
      factMap.set(key, fact)
      for (const other of nodes) {
        if (other !== nc && !fact.coccur_set.includes(other)) {
          fact.coccur_set.push(other)
        }
      }
    }
  }

  return [...factMap.values()].sort((a, b) => a.node_code.localeCompare(b.node_code) || a.year - b.year)
}

/** 产出节点—题—年事实表（读真实 bank.db，委托 aggregateFacts） */
export function computeFacts(filters: StatsFilters = {}): NodeQuestionYearFact[] {
  const db = getBankDb()
  const primaryRows = db
    .select({
      questionId: questions.questionId,
      year: questions.year,
      paperType: questions.paperType,
      score: questions.score,
      nodeCode: questionTags.nodeCode,
    })
    .from(questions)
    .innerJoin(questionTags, eq(questionTags.questionId, questions.questionId))
    .where(eq(questionTags.role, 'primary'))
    .all() as PrimaryRow[]
  const allTags = db.select({ questionId: questionTags.questionId, nodeCode: questionTags.nodeCode }).from(questionTags).all() as TagRow[]
  const groups = db.select({ year: questionGroups.year, memberIds: questionGroups.memberIds }).from(questionGroups).all() as GroupRow[]
  return aggregateFacts(primaryRows, allTags, groups, filters)
}

/**
 * 覆盖度：节点 → 命中题数（主+次标签为该节点或其后代的去重题目数）。
 * 聚合唯一在 stats.ts，供热力图/覆盖度/网络共用，禁止别处另写。
 */
export function computeCoverage(): Map<string, number> {
  const db = getBankDb()
  const nodes = db.select({ nodeCode: knowledgeNodes.nodeCode, parentCode: knowledgeNodes.parentCode }).from(knowledgeNodes).all()
  const parentOf = new Map(nodes.map((n) => [n.nodeCode, n.parentCode]))
  const tags = db.select().from(questionTags).all()
  const byQuestion = new Map<string, string[]>()
  for (const t of tags) {
    const arr = byQuestion.get(t.questionId) ?? []
    arr.push(t.nodeCode)
    byQuestion.set(t.questionId, arr)
  }
  const countByNode = new Map<string, number>()
  for (const nodeCodes of byQuestion.values()) {
    const hit = new Set<string>()
    for (const code of nodeCodes) {
      let c: string | null = code
      while (c) {
        hit.add(c)
        c = parentOf.get(c) ?? null
      }
    }
    for (const c of hit) {
      countByNode.set(c, (countByNode.get(c) ?? 0) + 1)
    }
  }
  return countByNode
}

export interface YearScoreCheck {
  year: number
  /** 期望卷面总分；null 表示该年不在期望范围内（如误解析出的未知年份） */
  expectedTotal: number | null
  actualTotal: number
  diff: number
  ok: boolean
}

/**
 * 校验红线（需求 4.6）：任一年「主节点分值合计 == 卷面总分」。
 * 不符则返回差额（diff），阻断式，禁止静默修正。
 * 遍历「事实年份 ∪ 期望年份」的并集：事实中出现未知年份时同样报错（不静默通过）。
 */
export function validateYearScoreTotals(
  facts: NodeQuestionYearFact[],
  expectedByYear: Record<number, number>,
): YearScoreCheck[] {
  const byYear = new Map<number, number>()
  for (const fact of facts) {
    byYear.set(fact.year, (byYear.get(fact.year) ?? 0) + fact.primary_score)
  }
  const years = new Set<number>([
    ...Object.keys(expectedByYear).map(Number),
    ...byYear.keys(),
  ])
  return [...years].sort((a, b) => a - b).map((year) => {
    const expectedTotal = expectedByYear[year] ?? null
    const actualTotal = byYear.get(year) ?? 0
    if (expectedTotal === null) {
      // 未知年份：不在期望范围，红线不得静默通过
      return { year, expectedTotal: null, actualTotal, diff: actualTotal, ok: false }
    }
    const diff = actualTotal - expectedTotal
    return { year, expectedTotal, actualTotal, diff, ok: Math.abs(diff) < 1e-9 }
  })
}

export type HeatmapMetric = 'score' | 'count' | 'ratio'

export interface HeatmapCell {
  /** 行（节点/主题/考点/图像/模块名） */
  row: string
  /** 行标识（节点/考点编号；用于下钻） */
  rowCode?: string
  /** 列（年份/题型） */
  col: string
  value: number
}

interface NodeRow {
  nodeCode: string
  name: string
  level: number
  parentCode: string | null
  moduleCode: string
}

function loadNodeTree(): Map<string, NodeRow> {
  const db = getBankDb()
  return new Map(db.select().from(knowledgeNodes).all().map((n) => [n.nodeCode, n as NodeRow]))
}

function ancestorAt(nodes: Map<string, NodeRow>, code: string, level: number): string | null {
  let c: string | null = code
  while (c) {
    const n = nodes.get(c)
    if (!n) return null
    if (n.level === level) return c
    c = n.parentCode
  }
  return null
}

/**
 * 六类热力图（需求 5.5）。同一份事实表/同一聚合层做 pivot，禁止别处另写。
 * metric：score 分值 / count 题数 / ratio 占比（分值占比）。
 */
/** 题目维度通用过滤（年份/卷型/图像类型），供考点/图像类热力图复用 */
function questionConds(filters: StatsFilters) {
  const conds = []
  if (filters.years?.length) conds.push(inArray(questions.year, filters.years))
  if (filters.paperTypes?.length) conds.push(inArray(questions.paperType, filters.paperTypes))
  if (filters.figureTypes?.length) conds.push(inArray(questions.figureType, filters.figureTypes))
  return conds
}

/** 逐年「去重题目」分值合计（占比分母，避免 M:N 考点/多图重复计分） */
function yearScoreTotal(filters: StatsFilters): Map<number, number> {
  const db = getBankDb()
  const conds = questionConds(filters)
  const rows = db.select({ year: questions.year, score: questions.score }).from(questions).where(conds.length ? and(...conds) : undefined).all()
  const m = new Map<number, number>()
  for (const r of rows) m.set(r.year, (m.get(r.year) ?? 0) + r.score)
  return m
}

export function heatmap(
  type: HeatmapType,
  filters: StatsFilters = {},
  metric: HeatmapMetric = 'score',
  level = 4,
): { type: HeatmapType; cells: HeatmapCell[] } {
  const db = getBankDb()
  const cells: HeatmapCell[] = []

  if (type === 'point-year' || type === 'point-type') {
    // 考点维度：只取二级考点（parent 非空）；应用年份/卷型/模块过滤
    const conds = questionConds(filters)
    if (filters.moduleCodes?.length) conds.push(inArray(examPoints.moduleCode, filters.moduleCodes))
    conds.push(sql`${examPoints.parentCode} IS NOT NULL`)
    const rows = db
      .select({
        pointName: examPoints.name,
        pointCode: examPoints.pointCode,
        year: questions.year,
        questionType: questions.questionType,
        score: questions.score,
        questionId: questions.questionId,
      })
      .from(questions)
      .innerJoin(questionPoints, eq(questionPoints.questionId, questions.questionId))
      .innerJoin(examPoints, eq(examPoints.pointCode, questionPoints.pointCode))
      .where(and(...conds))
      .all()
    cells.push(...pivot(rows, type === 'point-year' ? 'year' : 'questionType', 'pointName', 'pointCode', metric, yearScoreTotal(filters)))
  } else if (type === 'figure-year') {
    const conds = questionConds(filters)
    conds.push(sql`${questions.figureType} IS NOT NULL`)
    const rows = db
      .select({ figureType: questions.figureType, year: questions.year, score: questions.score, questionId: questions.questionId })
      .from(questions)
      .where(and(...conds))
      .all()
    cells.push(...pivot(rows, 'year', 'figureType', 'figureType', metric, yearScoreTotal(filters)))
  } else {
    // 节点维度：node-year / theme-year / module-weight
    const facts = computeFacts(filters)
    const nodes = loadNodeTree()
    const targetLevel = type === 'module-weight' ? 1 : type === 'theme-year' ? 2 : level
    const agg = new Map<string, { score: number; count: number }>()
    for (const f of facts) {
      const key = ancestorAt(nodes, f.node_code, targetLevel)
      if (!key) continue
      const col = String(f.year)
      const k = `${key}|${col}`
      const cur = agg.get(k) ?? { score: 0, count: 0 }
      cur.score += f.primary_score
      cur.count += f.primary_count
      agg.set(k, cur)
    }
    const nodeName = new Map<string, string>()
    for (const [code, n] of nodes) nodeName.set(code, n.name)
    // 列合计（占比分母）
    const colTotal = new Map<string, number>()
    for (const [k, v] of agg) colTotal.set(k.split('|')[1]!, (colTotal.get(k.split('|')[1]!) ?? 0) + v.score)
    for (const [k, v] of agg) {
      const [code, col] = k.split('|')
      cells.push({ row: nodeName.get(code!) ?? code!, rowCode: code!, col: col!, value: metricValue(v, col!, metric, colTotal) })
    }
  }

  return { type, cells }
}

function metricValue(
  v: { score: number; count: number },
  col: string,
  metric: HeatmapMetric,
  colTotal: Map<string, number>,
): number {
  if (metric === 'count') return v.count
  if (metric === 'ratio') {
    const total = colTotal.get(col) ?? 0
    return total > 0 ? Math.round((v.score / total) * 1000) / 1000 : 0
  }
  return v.score
}

function pivot(
  rows: { year: number; questionType?: string; score: number; pointName?: string; pointCode?: string; figureType?: string | null }[],
  colKey: 'year' | 'questionType',
  rowKey: 'pointName' | 'figureType',
  rowCodeKey: 'pointCode' | 'figureType',
  metric: HeatmapMetric,
  colTotalOverride?: Map<number, number>,
): HeatmapCell[] {
  const agg = new Map<string, { score: number; count: number; rowCode: string }>()
  for (const r of rows) {
    const col = String(colKey === 'year' ? r.year : r.questionType)
    const row = String(r[rowKey])
    const rowCode = String(r[rowCodeKey] ?? row)
    const k = `${row}|${col}`
    const cur = agg.get(k) ?? { score: 0, count: 0, rowCode }
    cur.score += r.score
    cur.count += 1
    agg.set(k, cur)
  }
  // 占比分母：优先用「去重题目」逐年合计（避免 M:N 考点重复计分），否则按聚合行合计
  const colTotal = new Map<string, number>()
  if (colTotalOverride) {
    for (const [year, total] of colTotalOverride) colTotal.set(String(year), total)
  } else {
    for (const [k, v] of agg) colTotal.set(k.split('|')[1]!, (colTotal.get(k.split('|')[1]!) ?? 0) + v.score)
  }
  return [...agg.entries()].map(([k, v]) => {
    const [row, col] = k.split('|')
    return { row: row!, rowCode: v.rowCode, col: col!, value: metricValue(v, col!, metric, colTotal) }
  })
}

/** 共现矩阵（需求 5.5②）：节点/考点间共现频次，同组两节点同现计 1 次，阈值过滤 */
export interface MatrixCell {
  source: string
  target: string
  count: number
}

export function cooccurrenceMatrix(filters: StatsFilters = {}, threshold = 2): MatrixCell[] {
  const db = getBankDb()
  const tags = db.select().from(questionTags).all()
  const groups = db.select().from(questionGroups).all()
  const { years, paperTypes } = filters
  const tagByQuestion = new Map<string, string[]>()
  for (const t of tags) {
    const arr = tagByQuestion.get(t.questionId) ?? []
    arr.push(t.nodeCode)
    tagByQuestion.set(t.questionId, arr)
  }
  // 题目卷型（用于卷型过滤）
  const qPaperType = new Map(
    db.select({ id: questions.questionId, pt: questions.paperType }).from(questions).all().map((r) => [r.id, r.pt as PaperType]),
  )
  const pairCount = new Map<string, number>()
  for (const g of groups) {
    if (years && years.length && !years.includes(g.year ?? 0)) continue
    let memberIds: string[] = []
    try {
      memberIds = JSON.parse(g.memberIds ?? '[]') as string[]
    } catch { /* ignore */ }
    if (paperTypes && paperTypes.length) {
      const pts = memberIds.map((mid) => qPaperType.get(mid)).filter((p): p is PaperType => !!p)
      if (!pts.some((p) => paperTypes.includes(p))) continue
    }
    const nodeSet = new Set<string>()
    for (const qid of memberIds) {
      for (const nc of tagByQuestion.get(qid) ?? []) nodeSet.add(nc)
    }
    const nodes = [...nodeSet]
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i]! < nodes[j]! ? nodes[i]! : nodes[j]!
        const b = nodes[i]! < nodes[j]! ? nodes[j]! : nodes[i]!
        const k = `${a}|${b}`
        pairCount.set(k, (pairCount.get(k) ?? 0) + 1)
      }
    }
  }
  return [...pairCount.entries()]
    .filter(([, count]) => count >= threshold)
    .map(([k, count]) => {
      const [source, target] = k.split('|')
      return { source: source!, target: target!, count }
    })
}

/** 覆盖度看板（需求 5.5③ / 验收 7）：命中/零命中/未打标分列 + 冷热榜 */
export function coverageBoard() {
  const db = getBankDb()
  const coverage = computeCoverage()
  const nodes = db.select().from(knowledgeNodes).all()
  const hit: { code: string; name: string; count: number }[] = []
  const zeroHit: { code: string; name: string }[] = []
  for (const n of nodes) {
    const c = coverage.get(n.nodeCode) ?? 0
    if (n.level === 4) {
      if (c > 0) hit.push({ code: n.nodeCode, name: n.name, count: c })
      else zeroHit.push({ code: n.nodeCode, name: n.name })
    }
  }
  // 未打标题目
  const untagged = db
    .select({ questionId: questions.questionId })
    .from(questions)
    .leftJoin(questionTags, and(eq(questionTags.questionId, questions.questionId), eq(questionTags.role, 'primary')))
    .where(sql`${questionTags.nodeCode} IS NULL`)
    .all()
  const hot = [...hit].sort((a, b) => b.count - a.count).slice(0, 10)
  const cold = [...hit].sort((a, b) => a.count - b.count).slice(0, 10)
  // 教程覆盖（验收 2）：每节点绑定教程片段或显式标「待补」
  const tutorialNodes = new Set(db.select({ nodeCode: tutorials.nodeCode }).from(tutorials).all().map((t) => t.nodeCode))
  const tutorialMissing = nodes.filter((n) => n.level >= 1 && !tutorialNodes.has(n.nodeCode))
  return {
    hitCount: hit.length,
    zeroHitCount: zeroHit.length,
    untaggedCount: untagged.length,
    tutorialCount: tutorialNodes.size,
    tutorialMissingCount: tutorialMissing.length,
    zeroHit: zeroHit.map((z) => ({ nodeCode: z.code, name: z.name })),
    untagged: untagged.map((u) => u.questionId),
    hot,
    cold,
  }
}

/** 趋势对比（需求 5.5④）：模块分值占比演化 + 开放题数量 */
export function trend(filters: StatsFilters = {}) {
  const db = getBankDb()
  const facts = computeFacts(filters)
  // 模块（一级）逐年分值占比
  const moduleByYear = new Map<string, number>()
  const yearTotal = new Map<number, number>()
  for (const f of facts) {
    const mod = f.node_code.split('.')[0]!
    moduleByYear.set(`${mod}|${f.year}`, (moduleByYear.get(`${mod}|${f.year}`) ?? 0) + f.primary_score)
    yearTotal.set(f.year, (yearTotal.get(f.year) ?? 0) + f.primary_score)
  }
  const moduleRatio = [...moduleByYear.entries()].map(([k, score]) => {
    const [mod, year] = k.split('|')
    const total = yearTotal.get(Number(year)) ?? 0
    return { module: mod!, year: Number(year), ratio: total > 0 ? Math.round((score / total) * 1000) / 1000 : 0 }
  })
  // 开放题数量（按年）
  const openByYear = db
    .select({ year: questions.year })
    .from(questions)
    .where(eq(questions.isOpen, 1))
    .all()
  const openCount = new Map<number, number>()
  for (const r of openByYear) openCount.set(r.year, (openCount.get(r.year) ?? 0) + 1)

  // 题型/难度多维趋势（逐年题数，跨卷型用占比口径）
  const qMeta = db
    .select({ year: questions.year, questionType: questions.questionType, difficultyManual: questions.difficultyManual })
    .from(questions)
    .all()
  const typeCount = new Map<string, number>()
  const diffCount = new Map<string, number>()
  const yearQCount = new Map<number, number>()
  for (const r of qMeta) {
    yearQCount.set(r.year, (yearQCount.get(r.year) ?? 0) + 1)
    if (r.questionType) typeCount.set(`${r.questionType}|${r.year}`, (typeCount.get(`${r.questionType}|${r.year}`) ?? 0) + 1)
    if (r.difficultyManual) diffCount.set(`${r.difficultyManual}|${r.year}`, (diffCount.get(`${r.difficultyManual}|${r.year}`) ?? 0) + 1)
  }
  const ratio = (n: number, year: number) => (yearQCount.get(year) ?? 0) > 0 ? Math.round((n / yearQCount.get(year)!) * 1000) / 1000 : 0
  const typeRatio = [...typeCount.entries()].map(([k, n]) => {
    const [t, year] = k.split('|')
    return { type: t!, year: Number(year), ratio: ratio(n, Number(year)) }
  })
  const difficultyRatio = [...diffCount.entries()].map(([k, n]) => {
    const [d, year] = k.split('|')
    return { difficulty: d!, year: Number(year), ratio: ratio(n, Number(year)) }
  })

  return {
    moduleRatio,
    openQuestions: [...openCount.entries()].sort((a, b) => a[0]! - b[0]!).map(([year, count]) => ({ year, count })),
    typeRatio,
    difficultyRatio,
  }
}

// 难度回填冷启动红线（CLAUDE.md）
export const DIFFICULTY_MIN_ANSWERS = 30
export const DIFFICULTY_MIN_ACCOUNTS = 10

/** 纯口径：1 − 平均得分率；不足冷启动阈值返回 null（不写入） */
export function systemDifficulty(scoreRates: number[], distinctAccounts: number): number | null {
  if (scoreRates.length < DIFFICULTY_MIN_ANSWERS || distinctAccounts < DIFFICULTY_MIN_ACCOUNTS) return null
  const avg = scoreRates.reduce((s, r) => s + r, 0) / scoreRates.length
  return Math.round((1 - avg) * 1000) / 1000
}

/**
 * 难度回填（系统级，CLAUDE.md 口径）：1 − 平均得分率 → difficulty_system。
 * 冷启动红线：任一题需 ≥30 条作答且 ≥10 账号 才写入；个人作答参与聚合但不进他人推荐画像。
 */
export function backfillDifficultySystem(): { updated: number; skipped: number } {
  const udb = getUserDb()
  const bdb = getBankDb()
  const rows = udb
    .select({ questionId: answers.questionId, userId: answers.userId, scoreRate: answers.scoreRate })
    .from(answers)
    .all()
  const agg = new Map<string, { rates: number[]; users: Set<string> }>()
  for (const r of rows) {
    if (r.scoreRate == null) continue
    const a = agg.get(r.questionId) ?? { rates: [], users: new Set<string>() }
    a.rates.push(r.scoreRate)
    a.users.add(r.userId)
    agg.set(r.questionId, a)
  }
  let updated = 0
  let skipped = 0
  for (const [qid, a] of agg) {
    const difficulty = systemDifficulty(a.rates, a.users.size)
    if (difficulty == null) {
      skipped++
      continue
    }
    bdb
      .update(questions)
      .set({ difficultySystem: difficulty, difficultyCalcAt: new Date().toISOString() })
      .where(eq(questions.questionId, qid))
      .run()
    updated++
  }
  return { updated, skipped }
}

/** 系统难度 → 易/中/难分档（CLAUDE.md：得分率 ≥0.75 易 / 0.45—0.75 中 / <0.45 难） */
export function difficultyLevelFromSystem(difficulty: number): '易' | '中' | '难' {
  // difficulty = 1 − 得分率
  if (difficulty <= 0.25) return '易'
  if (difficulty <= 0.55) return '中'
  return '难'
}

/** 单题难度回填：达标后写入 difficulty_system + 计算时点（作答提交后自动触发） */
export function backfillDifficultyForQuestion(questionId: string): { updated: boolean; difficulty?: number } {
  const udb = getUserDb()
  const bdb = getBankDb()
  const rows = udb
    .select({ userId: answers.userId, scoreRate: answers.scoreRate })
    .from(answers)
    .where(eq(answers.questionId, questionId))
    .all()
  const rates = rows.filter((r) => r.scoreRate != null).map((r) => r.scoreRate!)
  const users = new Set(rows.map((r) => r.userId))
  const difficulty = systemDifficulty(rates, users.size)
  if (difficulty == null) return { updated: false }
  bdb
    .update(questions)
    .set({ difficultySystem: difficulty, difficultyCalcAt: new Date().toISOString() })
    .where(eq(questions.questionId, questionId))
    .run()
  return { updated: true, difficulty }
}
