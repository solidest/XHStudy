import { eq, like, or, inArray } from 'drizzle-orm'
import { getBankDb } from '../../../../db/client'
import { questions, questionTags, knowledgeNodes } from '../../../../db/schema.bank'
import { raiseApiError } from '../../../../utils/api-error'

export default defineEventHandler((event) => {
  const code = getRouterParam(event, 'code')
  if (!code) raiseApiError(404, 'NOT_FOUND', '缺少节点编号')
  const db = getBankDb()

  // 该节点 + 全部后代
  const desc = db.select({ nodeCode: knowledgeNodes.nodeCode }).from(knowledgeNodes)
    .where(or(eq(knowledgeNodes.nodeCode, code), like(knowledgeNodes.nodeCode, `${code}.%`)))
    .all()
  const codes = desc.map((d) => d.nodeCode)
  if (!codes.length) return { nodeCode: code, questions: [] }

  // 命中题：主/次标签为这些节点的题（去重）
  const rows = db.select({ questionId: questions.questionId })
    .from(questions)
    .innerJoin(questionTags, eq(questionTags.questionId, questions.questionId))
    .where(inArray(questionTags.nodeCode, codes))
    .all()
  const ids = [...new Set(rows.map((r) => r.questionId))]

  const items = ids.length
    ? db.select().from(questions).where(inArray(questions.questionId, ids)).all()
    : []

  return { nodeCode: code, total: items.length, questions: items }
})
