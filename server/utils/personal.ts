/**
 * 个人数据公共查询助手（收藏/错题/作答/提醒列表的题面摘要 + 主节点关联）。
 * 全部只读 bank.db；个人数据强隔离在各自 endpoint 中按 user.id 过滤。
 */
import { inArray } from 'drizzle-orm'
import { getBankDb } from '../db/client'
import { questions, questionTags, knowledgeNodes } from '../db/schema.bank'

export interface QuestionSummary {
  questionId: string
  year: number
  questionType: string
  score: number
  stem: string
}

export function questionSummaries(ids: string[]): Map<string, QuestionSummary> {
  const map = new Map<string, QuestionSummary>()
  if (!ids.length) return map
  const db = getBankDb()
  const rows = db
    .select({
      questionId: questions.questionId,
      year: questions.year,
      questionType: questions.questionType,
      score: questions.score,
      stem: questions.stem,
    })
    .from(questions)
    .where(inArray(questions.questionId, ids))
    .all()
  for (const r of rows) map.set(r.questionId, r)
  return map
}

/** 每题主节点（用于错题本跳同类/教程） */
export function primaryNodeMap(ids: string[]): Map<string, { code: string; name: string }> {
  const map = new Map<string, { code: string; name: string }>()
  if (!ids.length) return map
  const db = getBankDb()
  const tags = db
    .select({ questionId: questionTags.questionId, nodeCode: questionTags.nodeCode, role: questionTags.role })
    .from(questionTags)
    .where(inArray(questionTags.questionId, ids))
    .all()
    .filter((t) => t.role === 'primary')
  const codes = [...new Set(tags.map((t) => t.nodeCode))]
  const names = new Map(
    db.select({ nodeCode: knowledgeNodes.nodeCode, name: knowledgeNodes.name })
      .from(knowledgeNodes)
      .where(inArray(knowledgeNodes.nodeCode, codes))
      .all()
      .map((n) => [n.nodeCode, n.name]),
  )
  for (const t of tags) {
    if (!map.has(t.questionId)) {
      map.set(t.questionId, { code: t.nodeCode, name: names.get(t.nodeCode) ?? t.nodeCode })
    }
  }
  return map
}
