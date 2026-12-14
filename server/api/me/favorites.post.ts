import { and, eq } from 'drizzle-orm'
import { getUserDb } from '../../db/client'
import { favorites } from '../../db/schema.user'
import { requirePersonal } from '../../utils/auth'

/** 收藏/取消收藏（切换） */
export default defineEventHandler(async (event) => {
  const user = requirePersonal(event)
  const body = await readBody<{ questionId?: string }>(event)
  const questionId = body?.questionId
  if (typeof questionId !== 'string' || !questionId) {
    throw createError({ statusCode: 400, statusMessage: 'questionId 必填' })
  }
  const db = getUserDb()
  const existing = db
    .select()
    .from(favorites)
    .where(and(eq(favorites.userId, user.id), eq(favorites.questionId, questionId)))
    .get()
  if (existing) {
    db.delete(favorites).where(and(eq(favorites.userId, user.id), eq(favorites.questionId, questionId))).run()
    return { favorited: false }
  }
  db.insert(favorites).values({ userId: user.id, questionId, createdAt: new Date().toISOString() }).run()
  return { favorited: true }
})
