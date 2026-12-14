import { eq, like, or, inArray } from 'drizzle-orm'
import { getBankDb } from '../../../db/client'
import { knowledgeNodes, questionTags, questions, tutorials } from '../../../db/schema.bank'
import { raiseApiError } from '../../../utils/api-error'

export default defineEventHandler((event) => {
  const code = getRouterParam(event, 'code')
  if (!code) raiseApiError(404, 'NOT_FOUND', '缺少节点编号')
  const db = getBankDb()

  const node = db.select().from(knowledgeNodes).where(eq(knowledgeNodes.nodeCode, code)).get()
  if (!node) raiseApiError(404, 'NOT_FOUND', `节点 ${code} 不存在`)

  // 该节点及后代的命中题
  const desc = db.select({ nodeCode: knowledgeNodes.nodeCode }).from(knowledgeNodes)
    .where(or(eq(knowledgeNodes.nodeCode, code), like(knowledgeNodes.nodeCode, `${code}.%`)))
    .all()
  const codes = desc.map((d) => d.nodeCode)
  const ids = [...new Set(
    db.select({ questionId: questionTags.questionId }).from(questionTags)
      .where(inArray(questionTags.nodeCode, codes)).all().map((r) => r.questionId),
  )]
  const qs = ids.length
    ? db.select().from(questions).where(inArray(questions.questionId, ids)).all()
    : []

  const tutorial = db.select().from(tutorials).where(eq(tutorials.nodeCode, code)).get() ?? null

  return { node, questions: qs, tutorial }
})
