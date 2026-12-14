import { eq } from 'drizzle-orm'
import { getBankDb } from '../../../db/client'
import { questions, questionTags, questionPoints, figures } from '../../../db/schema.bank'
import { requireUser, requirePermission } from '../../../utils/auth'
import { writeAudit } from '../../../utils/audit'

/** 删除题目（级联删标签/考点/配图，留痕） */
export default defineEventHandler((event) => {
  requirePermission(event, 'content:manage')
  const user = requireUser(event)
  const questionId = getRouterParam(event, 'id')
  if (!questionId) throw createError({ statusCode: 400, statusMessage: 'questionId 必填' })
  const db = getBankDb()
  const existing = db.select().from(questions).where(eq(questions.questionId, questionId)).get()
  if (!existing) throw createError({ statusCode: 404, statusMessage: '题目不存在' })
  db.delete(questionTags).where(eq(questionTags.questionId, questionId)).run()
  db.delete(questionPoints).where(eq(questionPoints.questionId, questionId)).run()
  db.delete(figures).where(eq(figures.questionId, questionId)).run()
  db.delete(questions).where(eq(questions.questionId, questionId)).run()
  writeAudit({ actorId: user.id, action: '删', target: `question:${questionId}`, detail: `删除题目 ${questionId}` })
  return { ok: true, removed: questionId }
})
