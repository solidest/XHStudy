import { z } from 'zod'
import { and, eq, gte, lte, gt, or, inArray, like, desc, asc, sql, count, exists } from 'drizzle-orm'
import { getBankDb, getBankRaw } from '../../db/client'
import { questions, questionTags, questionPoints, questionGroups, knowledgeNodes, figures } from '../../db/schema.bank'
import { raiseApiError } from '../../utils/api-error'
import { allowAnswer } from '../../utils/auth'
import { toMatchQuery } from '../../utils/fts'
import { difficultyLevelFromSystem } from '../../services/stats'

const searchSchema = z.object({
  year: z.coerce.number().int().min(2014).max(2025).optional(),
  yearFrom: z.coerce.number().int().optional(),
  yearTo: z.coerce.number().int().optional(),
  paperType: z.enum(['文综', '等级考']).optional(),
  questionType: z.enum(['单选', '填空', '简答', '论述', '作图']).optional(),
  scoreMin: z.coerce.number().optional(),
  scoreMax: z.coerce.number().optional(),
  pointCode: z.string().optional(),
  nodeCode: z.string().optional(),
  regionScope: z.enum(['中国', '世界', '北京本地']).optional(),
  regionName: z.string().optional(),
  figureType: z.enum(['区域图', '等值线', '剖面', '统计图', '框图', '景观照片']).optional(),
  abilityLevel: z.enum(['识记', '理解', '应用', '评价']).optional(),
  difficulty: z.enum(['易', '中', '难']).optional(),
  questionNo: z.string().optional(),
  keyword: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).default(0),
})

export default defineEventHandler(async (event) => {
  const parsed = searchSchema.safeParse(getQuery(event))
  if (!parsed.success) {
    raiseApiError(400, 'VALIDATION_ERROR', parsed.error.issues.map((i) => i.message).join('；'))
  }
  const f = parsed.data
  const db = getBankDb()
  const allow = allowAnswer(event)
  const conds = []

  // 年份
  if (f.year != null) {
    conds.push(eq(questions.year, f.year))
  } else {
    if (f.yearFrom != null) conds.push(gte(questions.year, f.yearFrom))
    if (f.yearTo != null) conds.push(lte(questions.year, f.yearTo))
  }
  if (f.paperType) conds.push(eq(questions.paperType, f.paperType))
  if (f.questionType) conds.push(eq(questions.questionType, f.questionType))
  if (f.scoreMin != null) conds.push(gte(questions.score, f.scoreMin))
  if (f.scoreMax != null) conds.push(lte(questions.score, f.scoreMax))
  if (f.regionScope) conds.push(eq(questions.regionScope, f.regionScope))
  if (f.regionName) conds.push(like(questions.regionName, `%${f.regionName}%`))
  if (f.figureType) conds.push(eq(questions.figureType, f.figureType))
  if (f.abilityLevel) conds.push(eq(questions.abilityLevel, f.abilityLevel))
  // 统一难度筛选：系统回填优先（difficulty_system 非空），否则人工初判
  if (f.difficulty) {
    const sysIsNull = sql`${questions.difficultySystem} IS NULL`
    if (f.difficulty === '易') {
      conds.push(or(and(sql`${questions.difficultySystem} IS NOT NULL`, lte(questions.difficultySystem, 0.25)), and(sysIsNull, eq(questions.difficultyManual, '易'))))
    } else if (f.difficulty === '中') {
      conds.push(or(and(sql`${questions.difficultySystem} IS NOT NULL`, gt(questions.difficultySystem, 0.25), lte(questions.difficultySystem, 0.55)), and(sysIsNull, eq(questions.difficultyManual, '中'))))
    } else {
      conds.push(or(and(sql`${questions.difficultySystem} IS NOT NULL`, gt(questions.difficultySystem, 0.55)), and(sysIsNull, eq(questions.difficultyManual, '难'))))
    }
  }

  // 题号定位：支持「16(3)」「第 16(3) 题」「20」「第 20 题」等格式；小题带出题组整体
  if (f.questionNo) {
    const cleaned = f.questionNo.replace(/[第题\s]/g, '')
    const m = cleaned.match(/^(\d{1,2})[（(](\d{1,2})[)）]$/)
    if (m) {
      // 先定位该小题，再扩展到题组成员（题组整体检回）
      const matched = db.select({ questionId: questions.questionId }).from(questions)
        .where(and(eq(questions.mainQuestionNo, Number(m[1])), eq(questions.subQuestionNo, `(${m[2]})`)))
        .all()
      const idSet = new Set(matched.map((r) => r.questionId))
      const gs = db.select().from(questionGroups).all()
      for (const g of gs) {
        let memberIds: string[] = []
        try {
          memberIds = JSON.parse(g.memberIds ?? '[]') as string[]
        } catch { /* ignore */ }
        if (memberIds.some((mid) => idSet.has(mid))) {
          for (const mid of memberIds) idSet.add(mid)
        }
      }
      if (idSet.size) conds.push(inArray(questions.questionId, [...idSet]))
      else conds.push(sql`0`)
    } else {
      const n = Number(cleaned)
      if (!Number.isNaN(n)) conds.push(eq(questions.mainQuestionNo, n))
    }
  }

  // 考点
  if (f.pointCode) {
    conds.push(exists(
      db.select({ n: sql`1` }).from(questionPoints)
        .where(and(eq(questionPoints.questionId, questions.questionId), eq(questionPoints.pointCode, f.pointCode))),
    ))
  }

  // 体系节点（含下级全部四级/三级）
  if (f.nodeCode) {
    const desc = db.select({ nodeCode: knowledgeNodes.nodeCode }).from(knowledgeNodes)
      .where(or(eq(knowledgeNodes.nodeCode, f.nodeCode), like(knowledgeNodes.nodeCode, `${f.nodeCode}.%`)))
      .all()
    const codes = desc.map((d) => d.nodeCode)
    if (codes.length) {
      conds.push(exists(
        db.select({ n: sql`1` }).from(questionTags)
          .where(and(eq(questionTags.questionId, questions.questionId), inArray(questionTags.nodeCode, codes))),
      ))
    } else {
      conds.push(sql`0`) // 节点不存在 → 空结果
    }
  }

  // 全文关键词（FTS5 按字切分；无 answer:view 时只查题干/选项，避免探测答案/解析）
  if (f.keyword && f.keyword.trim()) {
    const ids = searchByKeyword(f.keyword.trim(), allow)
    if (ids.length) {
      conds.push(inArray(questions.questionId, ids))
    } else {
      return { total: 0, items: [] }
    }
  }

  const where = conds.length ? and(...conds) : undefined
  const total = db.select({ n: count() }).from(questions).where(where).get()?.n ?? 0
  const rows = db.select().from(questions).where(where)
    .orderBy(desc(questions.year), asc(questions.mainQuestionNo), asc(questions.subQuestionNo))
    .limit(f.limit).offset(f.offset).all()

  // 批量取主标签 + 图
  const qids = rows.map((r) => r.questionId)
  const tags = qids.length ? db.select().from(questionTags).where(inArray(questionTags.questionId, qids)).all() : []
  const tagMap = new Map<string, { nodeCode: string; role: string }[]>()
  for (const t of tags) {
    const arr = tagMap.get(t.questionId) ?? []
    arr.push({ nodeCode: t.nodeCode, role: t.role })
    tagMap.set(t.questionId, arr)
  }

  // 题组信息（列表聚合 + 题组整体检回）
  const allGroups = db.select().from(questionGroups).all()
  const groupByQuestion = new Map<string, { groupId: string; material: string | null; memberIds: string[] }>()
  for (const g of allGroups) {
    let memberIds: string[] = []
    try {
      memberIds = JSON.parse(g.memberIds ?? '[]') as string[]
    } catch { /* ignore */ }
    for (const qid of memberIds) {
      groupByQuestion.set(qid, { groupId: g.groupId, material: g.material, memberIds })
    }
  }

  // 有效插图：自身 + 题组共享插图（图挂在组内首个成员上，全组共享）
  const figureScopeIds = new Set<string>()
  for (const qid of qids) {
    const g = groupByQuestion.get(qid)
    if (g) for (const m of g.memberIds) figureScopeIds.add(m)
    else figureScopeIds.add(qid)
  }
  const figRows = figureScopeIds.size ? db.select().from(figures).where(inArray(figures.questionId, [...figureScopeIds])).all() : []
  const figByQuestion = new Map<string, { figureId: string; path: string; caption: string | null; width: number | null; height: number | null }[]>()
  for (const f of figRows) {
    const g = groupByQuestion.get(f.questionId)
    const targets = g ? g.memberIds : [f.questionId]
    for (const t of targets) {
      const arr = figByQuestion.get(t) ?? []
      if (!arr.some((x) => x.figureId === f.figureId)) arr.push({ figureId: f.figureId, path: f.path, caption: f.caption, width: f.width, height: f.height })
      figByQuestion.set(t, arr)
    }
  }

  const items = rows.map((r) => {
    const difficulty = r.difficultySystem != null
      ? { level: difficultyLevelFromSystem(r.difficultySystem), source: 'system', calcAt: r.difficultyCalcAt, system: r.difficultySystem }
      : { level: r.difficultyManual, source: 'manual', calcAt: null, system: null }
    const group = groupByQuestion.get(r.questionId) ?? null
    // 题组的图只挂在组级（material 旁展示一次），成员不在 item.figures 重复
    const item: Record<string, unknown> = {
      ...r,
      difficulty,
      tags: tagMap.get(r.questionId) ?? [],
      group: group ? { ...group, figures: figByQuestion.get(group.memberIds[0] ?? r.questionId) ?? [] } : null,
      figures: group ? [] : (figByQuestion.get(r.questionId) ?? []),
    }
    if (!allow) {
      // 无 answer:view：不返回答案/解析/易错点（服务端安全边界，非前端折叠）
      item.answer = null
      item.analysis = null
      item.pitfall = null
    }
    return item
  })

  return { total, items }
})

/**
 * FTS5 关键词检索，返回命中的 question_id。
 * allowAnswer=false 时只检索题干/选项（公开字段），避免游客通过关键词探测答案/解析。
 */
function searchByKeyword(keyword: string, allowAnswer: boolean): string[] {
  if (!allowAnswer) {
    const db = getBankDb()
    const likeKw = `%${keyword}%`
    return db.select({ questionId: questions.questionId }).from(questions)
      .where(or(like(questions.stem, likeKw), like(questions.optionsJson, likeKw)))
      .all().map((r) => r.questionId)
  }
  const match = toMatchQuery(keyword)
  try {
    const raw = getBankRaw()
    const rows = raw.prepare('SELECT question_id FROM questions_fts WHERE questions_fts MATCH ? LIMIT 500').all(match) as { question_id: string }[]
    return rows.map((r) => r.question_id)
  } catch {
    const db = getBankDb()
    const likeKw = `%${keyword}%`
    return db.select({ questionId: questions.questionId }).from(questions)
      .where(or(like(questions.stem, likeKw), like(questions.analysis, likeKw)))
      .all().map((r) => r.questionId)
  }
}
