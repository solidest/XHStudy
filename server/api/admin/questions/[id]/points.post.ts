import { z } from 'zod'
import { eq, inArray } from 'drizzle-orm'
import { getBankDb } from '../../../../db/client'
import { questions, questionPoints, examPoints } from '../../../../db/schema.bank'
import { requireUser, requirePermission } from '../../../../utils/auth'
import { writeAudit } from '../../../../utils/audit'

const schema = z.object({
  pointCodes: z.array(z.string()).max(10),
})

/** 设置题目关联考点（整体替换，可多个，需求 4.3/5.9），留痕 */
export default defineEventHandler(async (event) => {
  requirePermission(event, 'content:manage')
  const user = requireUser(event)
  const questionId = getRouterParam(event, 'id')
  if (!questionId) throw createError({ statusCode: 400, statusMessage: 'questionId 必填' })
  const parsed = schema.safeParse(await readBody(event))
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: parsed.error.issues.map((i) => i.message).join('；') })

  const db = getBankDb()
  if (!db.select().from(questions).where(eq(questions.questionId, questionId)).get()) {
    throw createError({ statusCode: 404, statusMessage: '题目不存在' })
  }
  const validCodes = db.select({ pointCode: examPoints.pointCode }).from(examPoints).where(inArray(examPoints.pointCode, parsed.data.pointCodes)).all().map((r) => r.pointCode)

  db.delete(questionPoints).where(eq(questionPoints.questionId, questionId)).run()
  for (const c of validCodes) {
    db.insert(questionPoints).values({ questionId, pointCode: c }).run()
  }

  writeAudit({
    actorId: user.id,
    action: '改',
    target: `question-points:${questionId}`,
    detail: `设置考点 ${validCodes.join(',') || '(清空)'}`,
  })
  return { ok: true, pointCodes: validCodes }
})
