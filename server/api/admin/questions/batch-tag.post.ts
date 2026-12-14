import { z } from 'zod'
import { and, eq, inArray } from 'drizzle-orm'
import { getBankDb } from '../../../db/client'
import { questions, questionTags } from '../../../db/schema.bank'
import { requireUser, requirePermission } from '../../../utils/auth'
import { writeAudit } from '../../../utils/audit'

const schema = z.object({
  questionIds: z.array(z.string()).min(1),
  nodeCode: z.string().min(1),
  role: z.enum(['primary', 'secondary']),
  scope: z.enum(['point', 'theme']).optional(),
  kbVersion: z.string().min(1),
})

/** 批量打标：对一组题统一打主/次标签（primary 先替换、secondary 守 0-2），留痕 */
export default defineEventHandler(async (event) => {
  requirePermission(event, 'content:manage')
  const user = requireUser(event)
  const parsed = schema.safeParse(await readBody(event))
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: parsed.error.issues.map((i) => i.message).join('；') })
  }
  const { questionIds, nodeCode, role, scope, kbVersion } = parsed.data
  const db = getBankDb()
  const validIds = db.select({ questionId: questions.questionId }).from(questions).where(inArray(questions.questionId, questionIds)).all().map((r) => r.questionId)
  if (!validIds.length) throw createError({ statusCode: 400, statusMessage: '无有效题号' })

  const now = new Date().toISOString()
  let applied = 0
  for (const qid of validIds) {
    if (role === 'primary') {
      // primary 恒 1：删旧主标签，并清除同节点的次标签（主次互斥）
      db.delete(questionTags).where(and(eq(questionTags.questionId, qid), eq(questionTags.role, 'primary'))).run()
      db.delete(questionTags).where(and(eq(questionTags.questionId, qid), eq(questionTags.nodeCode, nodeCode), eq(questionTags.role, 'secondary'))).run()
    } else {
      // 次标签：同节点已作主标签则跳过（主次互斥）；再守 0-2 上限
      const asPrimary = db.select().from(questionTags).where(and(eq(questionTags.questionId, qid), eq(questionTags.nodeCode, nodeCode), eq(questionTags.role, 'primary'))).get()
      if (asPrimary) continue
      const existingSecondary = db.select().from(questionTags).where(and(eq(questionTags.questionId, qid), eq(questionTags.role, 'secondary'))).all()
      if (existingSecondary.length >= 2) continue
    }
    db.insert(questionTags).values({
      questionId: qid,
      nodeCode,
      role,
      scope: scope ?? null,
      kbVersion,
      taggedBy: `admin:${user.id}`,
      taggedAt: now,
    }).run()
    applied++
  }

  writeAudit({
    actorId: user.id,
    action: '改',
    target: `batch-tag:${nodeCode}/${role}`,
    detail: `批量打标 ${applied}/${validIds.length} 题 → ${nodeCode}（${role}）`,
  })
  return { ok: true, applied, total: validIds.length }
})
