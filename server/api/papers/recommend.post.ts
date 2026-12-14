import { z } from 'zod'
import { recommendPaper } from '../../services/recommend'
import { requirePermission } from '../../utils/auth'
import { raiseApiError } from '../../utils/api-error'

const schema = z.object({
  nodeCodes: z.array(z.string()).min(1),
  count: z.number().int().min(1).max(50),
  maxScore: z.number().optional(),
  difficultyMix: z.record(z.enum(['易', '中', '难']), z.number()).optional(),
  crossYear: z.boolean().optional(),
  excludeIds: z.array(z.string()).optional(),
})

export default defineEventHandler(async (event) => {
  requirePermission(event, 'paper:recommend')
  const parsed = schema.safeParse(await readBody(event))
  if (!parsed.success) {
    raiseApiError(400, 'VALIDATION_ERROR', parsed.error.issues.map((i) => i.message).join('；'))
  }
  return recommendPaper(parsed.data)
})
