import { z } from 'zod'
import { getBankDb } from '../db/client'
import { tagSuggestions } from '../db/schema.bank'
import { requireUser, requirePermission } from '../utils/auth'

const schema = z.object({
  questionId: z.string().min(1),
  nodeCode: z.string().min(1),
  role: z.enum(['primary', 'secondary']),
  scope: z.enum(['point', 'theme']).optional(),
  kbVersion: z.string().min(1),
})

/** 教师提交打标建议，进入待审队列（tag:suggest 权限） */
export default defineEventHandler(async (event) => {
  requirePermission(event, 'tag:suggest')
  const user = requireUser(event)
  const parsed = schema.safeParse(await readBody(event))
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: parsed.error.issues.map((i) => i.message).join('；') })
  }
  const { questionId, nodeCode, role, scope, kbVersion } = parsed.data
  const db = getBankDb()
  db.insert(tagSuggestions)
    .values({
      questionId,
      nodeCode,
      role,
      scope: scope ?? null,
      kbVersion,
      suggestedBy: user.id,
      status: 'pending',
      createdAt: new Date().toISOString(),
    })
    .run()
  return { submitted: true }
})
