/**
 * 规则型推荐引擎（CLAUDE.md 红线：只基于规则 + 共现统计，禁深度学习/向量训练）。
 * 任何推荐结果必带可读理由（主标签命中 → 次标签命中 → 加分因素）。
 * 降级链：可选题不足 → 放宽年份/卷型 → 相邻节点（同三级专题）扩展并显式标注 → 空。
 */
import { eq, inArray, and, or, like, notInArray } from 'drizzle-orm'
import { getBankDb, getUserDb } from '../db/client'
import { questions, questionTags, knowledgeNodes } from '../db/schema.bank'
import { mistakes, answers } from '../db/schema.user'
import type { RecommendedQuestion, RecommendationReason } from '#shared/types'

export interface RecommendPaperInput {
  nodeCodes: string[]
  count: number
  maxScore?: number
  difficultyMix?: Partial<Record<'易' | '中' | '难', number>>
  crossYear?: boolean
  /** 排除的题（已锁定，重新推荐其余时排除） */
  excludeIds?: string[]
}

function nodeNameMap(): Map<string, string> {
  const db = getBankDb()
  return new Map(db.select().from(knowledgeNodes).all().map((n) => [n.nodeCode, n.name]))
}

/** 该节点及全部后代 */
function nodeWithDescendants(code: string): string[] {
  const db = getBankDb()
  return db.select({ c: knowledgeNodes.nodeCode }).from(knowledgeNodes)
    .where(or(eq(knowledgeNodes.nodeCode, code), like(knowledgeNodes.nodeCode, `${code}.%`)))
    .all().map((r) => r.c)
}

/** 相邻节点：同三级专题（node_code 前 3 段相同）下的其他四级节点 */
function siblingNodes(code: string): string[] {
  const prefix = code.split('.').slice(0, 3).join('.')
  const db = getBankDb()
  return db.select({ c: knowledgeNodes.nodeCode }).from(knowledgeNodes)
    .where(and(eq(knowledgeNodes.level, 4), like(knowledgeNodes.nodeCode, `${prefix}.%`)))
    .all().map((r) => r.c)
}

function buildReason(
  primaryTag: { code: string; name: string },
  secondary?: { code: string; name: string },
  bonus?: string,
): RecommendationReason {
  return {
    primary: `主标签 ${primaryTag.code} ${primaryTag.name}`,
    ...(secondary ? { secondary: `次标签 ${secondary.code} ${secondary.name}` } : {}),
    ...(bonus ? { bonus } : {}),
  }
}

/** 近五年该主标签的命中次数（稀缺度加分） */
function scarcityCount(nodeCode: string, year: number): number {
  const db = getBankDb()
  const ids = db.select({ qid: questionTags.questionId }).from(questionTags)
    .where(eq(questionTags.nodeCode, nodeCode))
    .all().map((r) => r.qid)
  const rows = db.select({ year: questions.year }).from(questions)
    .where(inArray(questions.questionId, ids))
    .all()
  return rows.filter((r) => r.year >= year - 5 && r.year <= year).length
}

/**
 * 智能组卷（教师侧）。
 * 排序：节点匹配度（primary > secondary）→ 年份新鲜度 → 情境多样性 → 难度贴合度。
 */
export function recommendPaper(input: RecommendPaperInput): RecommendPaperResult {
  const db = getBankDb()
  const names = nodeNameMap()
  const { nodeCodes, count, maxScore, crossYear } = input

  const expanded = [...new Set(nodeCodes.flatMap((c) => nodeWithDescendants(c)))]

  const tagRows = db.select({
    qid: questionTags.questionId,
    nodeCode: questionTags.nodeCode,
    role: questionTags.role,
  }).from(questionTags).where(inArray(questionTags.nodeCode, expanded)).all()

  const primaryQids = new Set(tagRows.filter((t) => t.role === 'primary').map((t) => t.qid))
  const secondaryQids = new Set(tagRows.filter((t) => t.role === 'secondary').map((t) => t.qid))

  const qids = [...new Set([...primaryQids, ...secondaryQids])]
  const exclude = [...new Set(input.excludeIds ?? [])]
  const conds = [inArray(questions.questionId, qids)]
  if (exclude.length) conds.push(notInArray(questions.questionId, exclude))
  const rows = qids.length ? db.select().from(questions).where(and(...conds)).all() : []

  const scored = rows.map((q) => {
    const isPrimary = primaryQids.has(q.questionId)
    const matchScore = isPrimary ? 1 : 0.5
    const freshness = q.year / 2025
    const difficultyFit = input.difficultyMix?.[q.difficultyManual as '易' | '中' | '难'] ?? 0
    // 难度贴合作为真实约束：目标难度占比以高权重参与排序，而非仅加分
    return { q, isPrimary, difficultyFit, score: matchScore * 100 + freshness * 10 + difficultyFit * 80 }
  }).sort((a, b) => b.score - a.score)

  const result: RecommendedQuestion[] = []
  let totalScore = 0
  const usedYears = new Set<number>()
  const usedScenes = new Set<string>()

  function pushResult(s: (typeof scored)[number], bonusOverride?: string) {
    const primaryTag = tagRows.find((t) => t.qid === s.q.questionId && t.role === 'primary')
    const secondaryTag = tagRows.find((t) => t.qid === s.q.questionId && t.role === 'secondary')
    const pc = primaryTag ? { code: primaryTag.nodeCode, name: names.get(primaryTag.nodeCode) ?? primaryTag.nodeCode } : { code: '', name: '' }
    const sc = secondaryTag ? { code: secondaryTag.nodeCode, name: names.get(secondaryTag.nodeCode) ?? secondaryTag.nodeCode } : undefined
    const scarcity = primaryTag ? scarcityCount(primaryTag.nodeCode, s.q.year) : 0
    const parts: string[] = []
    if (s.difficultyFit > 0 && s.q.difficultyManual) parts.push(`难度贴合：${s.q.difficultyManual}`)
    if (scarcity > 0 && scarcity <= 3) parts.push(`近五年该主标签仅考 ${scarcity} 次，稀缺度高`)
    const bonus = bonusOverride ?? (parts.length ? parts.join('；') : undefined)
    result.push({
      question_id: s.q.questionId,
      match: s.isPrimary ? 'primary' : 'secondary',
      reason: buildReason(pc, sc, bonus),
    })
    totalScore += s.q.score
  }

  // 第 1 轮：严格（跨年多样性 + 情境多样性 + 分值上限）
  for (const s of scored) {
    if (result.length >= count) break
    if (!crossYear && usedYears.has(s.q.year)) continue
    if (maxScore != null && totalScore + s.q.score > maxScore) continue
    if (s.q.sceneTheme && usedScenes.has(s.q.sceneTheme)) continue
    pushResult(s)
    usedYears.add(s.q.year)
    if (s.q.sceneTheme) usedScenes.add(s.q.sceneTheme)
  }

  // 降级链第 1 步：放宽年份/卷型（忽略跨年/情境多样性，仅保留分值上限）
  if (result.length < count) {
    for (const s of scored) {
      if (result.length >= count) break
      if (result.some((r) => r.question_id === s.q.questionId)) continue
      if (maxScore != null && totalScore + s.q.score > maxScore) continue
      pushResult(s, '已放宽年份/卷型限制')
    }
  }

  // 降级链第 2 步：不足 → 相邻节点（同三级专题）扩展，显式标注
  if (result.length < count) {
    const existing = new Set(result.map((r) => r.question_id))
    const siblingQids = new Set<string>()
    for (const code of nodeCodes) {
      for (const sib of siblingNodes(code)) {
        for (const t of db.select({ qid: questionTags.questionId }).from(questionTags).where(eq(questionTags.nodeCode, sib)).all()) {
          if (!existing.has(t.qid)) siblingQids.add(t.qid)
        }
      }
    }
    for (const qid of siblingQids) {
      if (result.length >= count) break
      result.push({
        question_id: qid,
        match: 'adjacent',
        degraded: true,
        reason: { primary: `已跨至相邻知识点：${qid}（同三级专题扩展）` },
      })
    }
  }

  // 仍不足 → 返回空并说明（绝不凑低相关题）
  const note = result.length < count
    ? `可选题不足：已尝试放宽年份/卷型与相邻知识点扩展，仍无结果（未凑低相关题）`
    : undefined
  return { items: result, note }
}

export interface RecommendPaperResult {
  items: RecommendedQuestion[]
  note?: string
}

/** 同类题（学生侧）：主节点相同 + 图像类型/区域范围相似，同特征异年份 */
export function recommendSimilar(questionId: string): RecommendedQuestion[] {
  const db = getBankDb()
  const names = nodeNameMap()
  const q = db.select().from(questions).where(eq(questions.questionId, questionId)).get()
  if (!q) return []
  const primaryTag = db.select().from(questionTags).where(and(eq(questionTags.questionId, questionId), eq(questionTags.role, 'primary'))).get()
  if (!primaryTag) return []

  // 主节点相同的题（异年份）
  const tagRows = db.select().from(questionTags).where(eq(questionTags.nodeCode, primaryTag.nodeCode)).all()
  const sameNodeIds = [...new Set(tagRows.map((t) => t.questionId))].filter((id) => id !== questionId)
  if (!sameNodeIds.length) return []

  const sameNode = db.select().from(questions).where(inArray(questions.questionId, sameNodeIds)).all()
  const scored = sameNode
    .map((s) => {
      const figMatch = s.figureType != null && s.figureType === q.figureType ? 1 : 0
      const regMatch = s.regionScope != null && s.regionScope === q.regionScope ? 1 : 0
      return { s, score: figMatch + regMatch }
    })
    .sort((a, b) => b.score - a.score)

  const result: RecommendedQuestion[] = []
  for (const { s } of scored) {
    result.push({
      question_id: s.questionId,
      match: 'primary',
      reason: buildReason(
        { code: primaryTag.nodeCode, name: names.get(primaryTag.nodeCode) ?? primaryTag.nodeCode },
        undefined,
        `同类题（同主节点${q.figureType ? `·${q.figureType}` : ''}${q.regionScope ? `·${q.regionScope}` : ''}·${s.year} 年）`,
      ),
    })
    if (result.length >= 5) break
  }
  return result
}

/** 前置/进阶（学生侧）：基于树结构 */
export function recommendPrePost(questionId: string): RecommendedQuestion[] {
  const db = getBankDb()
  const names = nodeNameMap()
  const primaryTag = db.select().from(questionTags).where(and(eq(questionTags.questionId, questionId), eq(questionTags.role, 'primary'))).get()
  if (!primaryTag) return []
  const node = db.select().from(knowledgeNodes).where(eq(knowledgeNodes.nodeCode, primaryTag.nodeCode)).get()
  if (!node) return []

  const prefix = primaryTag.nodeCode.split('.').slice(0, 3).join('.')
  const siblings = db.select().from(knowledgeNodes).where(eq(knowledgeNodes.level, 4)).all()
    .filter((n) => n.nodeCode.startsWith(prefix + '.'))
    .sort((a, b) => a.nodeCode.localeCompare(b.nodeCode))

  const result: RecommendedQuestion[] = []
  const pushTag = (t: { questionId: string; role: string }, nodeCode: string, kind: string) => {
    if (result.some((r) => r.question_id === t.questionId)) return
    result.push({
      question_id: t.questionId,
      match: t.role === 'primary' ? 'primary' : 'secondary',
      reason: buildReason({ code: nodeCode, name: names.get(nodeCode) ?? nodeCode }, undefined, kind),
    })
  }

  // 前置：上级节点（三级专题）自身 —— 代表该专题的基础知识
  const parentTags = db.select().from(questionTags).where(eq(questionTags.nodeCode, prefix)).all()
  for (const t of parentTags) pushTag(t, prefix, '上级知识点')

  // 前置：同专题内编号更小（更基础）的四级知识点
  for (const sib of siblings) {
    if (sib.nodeCode === primaryTag.nodeCode) continue
    if (sib.nodeCode > primaryTag.nodeCode) continue
    const tags = db.select().from(questionTags).where(eq(questionTags.nodeCode, sib.nodeCode)).all()
    for (const t of tags) {
      pushTag(t, sib.nodeCode, '同专题基础知识点')
      if (result.length >= 5) return result
    }
  }

  // 进阶：同专题内编号更大（后续）的四级知识点
  for (const sib of siblings) {
    if (sib.nodeCode === primaryTag.nodeCode) continue
    if (sib.nodeCode < primaryTag.nodeCode) continue
    const tags = db.select().from(questionTags).where(eq(questionTags.nodeCode, sib.nodeCode)).all()
    for (const t of tags) {
      pushTag(t, sib.nodeCode, '同专题后续知识点')
      if (result.length >= 5) return result
    }
  }

  return result
}

/** 薄弱点补强（学生侧）：错题主节点分布 → 同节点未做题，≤10 题 */
export function recommendWeak(userId: string): RecommendedQuestion[] {
  const udb = getUserDb()
  const bdb = getBankDb()
  const names = nodeNameMap()
  const userMistakes = udb.select().from(mistakes).where(eq(mistakes.userId, userId)).all()
  const userAnswered = new Set(udb.select().from(answers).where(eq(answers.userId, userId)).all().map((a) => a.questionId))

  if (!userMistakes.length) return []

  const mistakeIds = userMistakes.map((m) => m.questionId)
  const tags = bdb.select().from(questionTags).where(inArray(questionTags.questionId, mistakeIds)).all()
  const primaryNodes = [...new Set(tags.filter((t) => t.role === 'primary').map((t) => t.nodeCode))]

  const result: RecommendedQuestion[] = []
  for (const node of primaryNodes) {
    const rows = bdb.select().from(questionTags).where(eq(questionTags.nodeCode, node)).all()
    for (const t of rows) {
      if (userAnswered.has(t.questionId)) continue
      if (result.some((r) => r.question_id === t.questionId)) continue
      result.push({
        question_id: t.questionId,
        match: t.role === 'primary' ? 'primary' : 'secondary',
        reason: buildReason({ code: node, name: names.get(node) ?? node }, undefined, '错题同节点补强'),
      })
      if (result.length >= 10) return result
    }
  }
  return result
}
