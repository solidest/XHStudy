import { z } from 'zod'
import { getUserDb } from '../../db/client'
import { reviewReminders } from '../../db/schema.user'
import { requirePersonal } from '../../utils/auth'

const schema = z.object({
  questionId: z.string().min(1),
  nextReviewAt: z.string().min(1),
})

/** 设置复习提醒（按题唯一，重复设置覆盖） */
export default defineEventHandler(async (event) => {
  const user = requirePersonal(event)
  const parsed = schema.safeParse(await readBody(event))
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: parsed.error.issues.map((i) => i.message).join('；') })
  }
  const { questionId, nextReviewAt } = parsed.data
  const db = getUserDb()
  db.insert(reviewReminders)
    .values({ userId: user.id, questionId, nextReviewAt })
    .onConflictDoUpdate({ target: [reviewReminders.userId, reviewReminders.questionId], set: { nextReviewAt } })
    .run()
  return { recorded: true }
})
