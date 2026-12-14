import { z } from 'zod'
import { and, eq } from 'drizzle-orm'
import { getBankDb } from '../../../../db/client'
import { tagSuggestions, questionTags } from '../../../../db/schema.bank'
import { requireUser, requirePermission } from '../../../../utils/auth'
import { writeAudit } from '../../../../utils/audit'

const schema = z.object({
  decision: z.enum(['approved', 'rejected']),
})

/** 审核打标建议（内容管理员）：approve 入库 question_tags（primary 先替换、secondary 遵守 0-2），留痕 */
export default defineEventHandler(async (event) => {
  requirePermission(event, 'content:manage')
  const user = requireUser(event)
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id)) throw createError({ statusCode: 400, statusMessage: 'id 非法' })
  const parsed = schema.safeParse(await readBody(event))
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: parsed.error.issues.map((i) => i.message).join('；') })

  const db = getBankDb()
  const s = db.select().from(tagSuggestions).where(eq(tagSuggestions.id, id)).get()
  if (!s || s.status !== 'pending') throw createError({ statusCode: 404, statusMessage: '建议不存在或已处理' })

  const now = new Date().toISOString()
  if (parsed.data.decision === 'approved') {
    if (s.role === 'primary') {
      // primary 恒 1：先删旧主标签，并清除同节点次标签（主次互斥）
      db.delete(questionTags).where(and(eq(questionTags.questionId, s.questionId), eq(questionTags.role, 'primary'))).run()
      db.delete(questionTags).where(and(eq(questionTags.questionId, s.questionId), eq(questionTags.nodeCode, s.nodeCode), eq(questionTags.role, 'secondary'))).run()
    } else {
      // 次标签：同节点已作主标签则拒绝（主次互斥）
      const asPrimary = db.select().from(questionTags).where(and(eq(questionTags.questionId, s.questionId), eq(questionTags.nodeCode, s.nodeCode), eq(questionTags.role, 'primary'))).get()
      if (asPrimary) {
        throw createError({ statusCode: 409, statusMessage: '该节点已是此题主标签，不能再作次标签' })
      }
      const existingSecondary = db.select().from(questionTags).where(and(eq(questionTags.questionId, s.questionId), eq(questionTags.role, 'secondary'))).all()
      if (existingSecondary.length >= 2) {
        throw createError({ statusCode: 409, statusMessage: '该题已有 2 个次标签，无法再添加' })
      }
    }
    db.insert(questionTags).values({
      questionId: s.questionId,
      nodeCode: s.nodeCode,
      role: s.role,
      scope: s.scope ?? null,
      kbVersion: s.kbVersion,
      taggedBy: `review:${user.id}`,
      taggedAt: now,
    }).run()
  }

  db.update(tagSuggestions).set({ status: parsed.data.decision, reviewedBy: user.id, reviewedAt: now }).where(eq(tagSuggestions.id, id)).run()

  // 留痕（user.db audit_log）
  writeAudit({
    actorId: user.id,
    action: parsed.data.decision === 'approved' ? '增' : '改',
    target: `tag_suggestion:${id}`,
    detail: `${parsed.data.decision === 'approved' ? '审核通过' : '驳回'}打标建议 #${id}（${s.questionId} → ${s.nodeCode}/${s.role}）`,
  })

  return { reviewed: true, decision: parsed.data.decision }
})
