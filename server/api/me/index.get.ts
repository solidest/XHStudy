/**
 * 个人数据（仅本人）：强隔离 `userId = ctx.user.id`，不接受外部 userId 参数。
 */
import { count, eq } from 'drizzle-orm'
import { getUserDb } from '../../db/client'
import { favorites, mistakes, answers } from '../../db/schema.user'
import { requirePersonal } from '../../utils/auth'

export default defineEventHandler((event) => {
  const user = requirePersonal(event)
  const db = getUserDb()

  const favoriteCount = db.select({ n: count() }).from(favorites).where(eq(favorites.userId, user.id)).get()?.n ?? 0
  const mistakeCount = db.select({ n: count() }).from(mistakes).where(eq(mistakes.userId, user.id)).get()?.n ?? 0
  const answerCount = db.select({ n: count() }).from(answers).where(eq(answers.userId, user.id)).get()?.n ?? 0

  return {
    user: { id: user.id, username: user.username, nickname: user.nickname ?? null, roles: user.roles },
    stats: { favorites: favoriteCount, mistakes: mistakeCount, answers: answerCount },
  }
})
