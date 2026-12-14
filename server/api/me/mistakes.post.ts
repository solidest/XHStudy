import { and, eq } from 'drizzle-orm'
import { getUserDb } from '../../db/client'
import { mistakes, reviewReminders } from '../../db/schema.user'
import { requirePersonal } from '../../utils/auth'

/** 错题复习间隔（天）：1 次→1 天、2 次→3 天、3 次→7 天、≥4 次→14 天 */
function reviewIntervalDays(wrongCount: number): number {
  if (wrongCount <= 1) return 1
  if (wrongCount === 2) return 3
  if (wrongCount === 3) return 7
  return 14
}

/** 记录错题（作答判错后调用，累计 wrongCount；自动生成复习提醒） */
export default defineEventHandler(async (event) => {
  const user = requirePersonal(event)
  const body = await readBody<{ questionId?: string }>(event)
  const questionId = body?.questionId
  if (typeof questionId !== 'string' || !questionId) {
    throw createError({ statusCode: 400, statusMessage: 'questionId 必填' })
  }
  const db = getUserDb()
  const now = new Date().toISOString()
  const existing = db
    .select()
    .from(mistakes)
    .where(and(eq(mistakes.userId, user.id), eq(mistakes.questionId, questionId)))
    .get()
  const wrongCount = (existing?.wrongCount ?? 0) + 1
  if (existing) {
    db.update(mistakes)
      .set({ wrongCount, lastWrongAt: now })
      .where(and(eq(mistakes.userId, user.id), eq(mistakes.questionId, questionId)))
      .run()
  } else {
    db.insert(mistakes).values({ userId: user.id, questionId, wrongCount, lastWrongAt: now }).run()
  }

  // 基于错题自动生成复习提醒（间隔随累计错次递增）
  const nextReviewAt = new Date(Date.now() + reviewIntervalDays(wrongCount) * 24 * 60 * 60 * 1000).toISOString()
  db.insert(reviewReminders)
    .values({ userId: user.id, questionId, nextReviewAt })
    .onConflictDoUpdate({ target: [reviewReminders.userId, reviewReminders.questionId], set: { nextReviewAt } })
    .run()

  return { recorded: true, nextReviewAt }
})
