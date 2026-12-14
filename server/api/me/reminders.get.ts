import { and, eq, lte } from 'drizzle-orm'
import { getUserDb } from '../../db/client'
import { reviewReminders } from '../../db/schema.user'
import { requirePersonal } from '../../utils/auth'
import { questionSummaries } from '../../utils/personal'

/** 到期复习提醒列表（仅本人，nextReviewAt <= 当前时间） */
export default defineEventHandler((event) => {
  const user = requirePersonal(event)
  const db = getUserDb()
  const now = new Date().toISOString()
  const rows = db
    .select()
    .from(reviewReminders)
    .where(and(eq(reviewReminders.userId, user.id), lte(reviewReminders.nextReviewAt, now)))
    .all()
  const summaries = questionSummaries(rows.map((r) => r.questionId))
  const items = rows.map((r) => ({
    questionId: r.questionId,
    nextReviewAt: r.nextReviewAt,
    ...summaries.get(r.questionId),
  }))
  return { items }
})
