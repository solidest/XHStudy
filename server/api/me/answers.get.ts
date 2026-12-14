import { desc, eq } from 'drizzle-orm'
import { getUserDb } from '../../db/client'
import { answers } from '../../db/schema.user'
import { requirePersonal } from '../../utils/auth'
import { questionSummaries } from '../../utils/personal'

/** 作答记录列表（仅本人） */
export default defineEventHandler((event) => {
  const user = requirePersonal(event)
  const db = getUserDb()
  const rows = db.select().from(answers).where(eq(answers.userId, user.id)).orderBy(desc(answers.answeredAt)).all()
  const summaries = questionSummaries(rows.map((r) => r.questionId))
  const items = rows.map((r) => ({
    questionId: r.questionId,
    respondedAnswer: r.respondedAnswer,
    scoreRate: r.scoreRate,
    answeredAt: r.answeredAt,
    ...summaries.get(r.questionId),
  }))
  return { items }
})
