import { z } from 'zod'
import { setSetting } from '../../services/settings'
import { requireUser, requirePermission } from '../../utils/auth'
import { writeAudit } from '../../utils/audit'

const schema = z.object({
  guestCanViewAnswers: z.boolean(),
})

/** 后台设置写入（内容管理员，content:manage），留痕 */
export default defineEventHandler(async (event) => {
  requirePermission(event, 'content:manage')
  const user = requireUser(event)
  const parsed = schema.safeParse(await readBody(event))
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: parsed.error.issues.map((i) => i.message).join('；') })
  }
  setSetting('guestCanViewAnswers', parsed.data.guestCanViewAnswers ? 'true' : 'false')
  writeAudit({
    actorId: user.id,
    action: '改',
    target: 'setting:guestCanViewAnswers',
    detail: `游客解析可见 → ${parsed.data.guestCanViewAnswers ? '开' : '关'}`,
  })
  return { ok: true, guestCanViewAnswers: parsed.data.guestCanViewAnswers }
})
