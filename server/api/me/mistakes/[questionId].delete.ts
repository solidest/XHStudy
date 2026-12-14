import { and, eq } from 'drizzle-orm'
import { getUserDb } from '../../../db/client'
import { mistakes } from '../../../db/schema.user'
import { requirePersonal } from '../../../utils/auth'

/** 从错题本移除（已掌握） */
export default defineEventHandler((event) => {
  const user = requirePersonal(event)
  const questionId = getRouterParam(event, 'questionId')
  if (!questionId) throw createError({ statusCode: 400, statusMessage: 'questionId 必填' })
  const db = getUserDb()
  db.delete(mistakes).where(and(eq(mistakes.userId, user.id), eq(mistakes.questionId, questionId))).run()
  return { removed: true }
})
