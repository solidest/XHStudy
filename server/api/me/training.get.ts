import { requirePersonal } from '../../utils/auth'
import { recommendWeak } from '../../services/recommend'
import { questionSummaries } from '../../utils/personal'

/**
 * 基于错题的训练序列（验收 13/需求 5.8）：错题主节点分布 → 同节点未做题补强，
 * 复用 recommendWeak 规则引擎（带可读理由），≤10 题。
 */
export default defineEventHandler((event) => {
  const user = requirePersonal(event)
  const recs = recommendWeak(user.id)
  const summaries = questionSummaries(recs.map((r) => r.question_id))
  const items = recs.map((r) => ({
    questionId: r.question_id,
    reason: r.reason,
    ...summaries.get(r.question_id),
  }))
  return { items, total: items.length }
})
