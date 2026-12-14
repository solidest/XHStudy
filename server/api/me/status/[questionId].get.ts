import { and, eq } from 'drizzle-orm'
import { getUserDb } from '../../../db/client'
import { favorites, mistakes, answers } from '../../../db/schema.user'
import { requirePersonal } from '../../../utils/auth'

/** 某题对当前用户的个人状态（收藏/错题/已作答） */
export default defineEventHandler((event) => {
  const user = requirePersonal(event)
  const questionId = getRouterParam(event, 'questionId')
  if (!questionId) throw createError({ statusCode: 400, statusMessage: 'questionId 必填' })
  const db = getUserDb()
  const favorited = !!db.select().from(favorites).where(and(eq(favorites.userId, user.id), eq(favorites.questionId, questionId))).get()
  const inMistakes = !!db.select().from(mistakes).where(and(eq(mistakes.userId, user.id), eq(mistakes.questionId, questionId))).get()
  const answered = !!db.select().from(answers).where(and(eq(answers.userId, user.id), eq(answers.questionId, questionId))).get()
  return { favorited, inMistakes, answered }
})
