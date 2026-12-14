import { z } from 'zod'
import { getUserDb } from '../../db/client'
import { answers } from '../../db/schema.user'
import { requirePersonal } from '../../utils/auth'
import { backfillDifficultyForQuestion } from '../../services/stats'

const schema = z.object({
  questionId: z.string().min(1),
  respondedAnswer: z.string().optional(),
  /** 得分率 0—1（难度回填数据源，不进入他人推荐画像） */
  scoreRate: z.number().min(0).max(1),
})

/** 提交作答（累计多次作答；达标后自动触发系统难度回填） */
export default defineEventHandler(async (event) => {
  const user = requirePersonal(event)
  const parsed = schema.safeParse(await readBody(event))
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: parsed.error.issues.map((i) => i.message).join('；') })
  }
  const { questionId, respondedAnswer, scoreRate } = parsed.data
  const db = getUserDb()
  const now = new Date().toISOString()
  db.insert(answers)
    .values({ userId: user.id, questionId, respondedAnswer: respondedAnswer ?? null, scoreRate, answeredAt: now })
    .run()

  // 达标自动切换系统难度（≥30 条作答且 ≥10 账号）
  const backfill = backfillDifficultyForQuestion(questionId)
  return { recorded: true, difficultySwitched: backfill.updated }
})
