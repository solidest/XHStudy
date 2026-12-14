import { backfillDifficultySystem } from '../../services/stats'
import { requirePermission } from '../../utils/auth'

/** 难度回填（系统级切算）：满足 ≥30 条作答且 ≥10 账号才写 difficulty_system */
export default defineEventHandler((event) => {
  requirePermission(event, 'content:manage')
  return backfillDifficultySystem()
})
