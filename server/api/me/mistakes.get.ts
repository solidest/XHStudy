import { desc, eq } from 'drizzle-orm'
import { getUserDb } from '../../db/client'
import { mistakes } from '../../db/schema.user'
import { requirePersonal } from '../../utils/auth'
import { questionSummaries, primaryNodeMap } from '../../utils/personal'

/** 错题本列表（仅本人，含主节点用于跳同类/教程） */
export default defineEventHandler((event) => {
  const user = requirePersonal(event)
  const db = getUserDb()
  const rows = db.select().from(mistakes).where(eq(mistakes.userId, user.id)).orderBy(desc(mistakes.lastWrongAt)).all()
  const summaries = questionSummaries(rows.map((r) => r.questionId))
  const nodes = primaryNodeMap(rows.map((r) => r.questionId))
  const items = rows.map((r) => ({
    questionId: r.questionId,
    wrongCount: r.wrongCount,
    lastWrongAt: r.lastWrongAt,
    primaryNode: nodes.get(r.questionId) ?? null,
    ...summaries.get(r.questionId),
  }))
  return { items }
})
