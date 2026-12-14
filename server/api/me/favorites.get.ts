import { eq } from 'drizzle-orm'
import { getUserDb } from '../../db/client'
import { favorites } from '../../db/schema.user'
import { requirePersonal } from '../../utils/auth'
import { questionSummaries } from '../../utils/personal'

/** 收藏列表（仅本人） */
export default defineEventHandler((event) => {
  const user = requirePersonal(event)
  const db = getUserDb()
  const rows = db.select().from(favorites).where(eq(favorites.userId, user.id)).all()
  const summaries = questionSummaries(rows.map((r) => r.questionId))
  const items = rows.map((r) => ({
    questionId: r.questionId,
    createdAt: r.createdAt,
    ...summaries.get(r.questionId),
  }))
  return { items }
})
