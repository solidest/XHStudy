import { eq } from 'drizzle-orm'
import { getBankDb } from '../../db/client'
import { tagSuggestions, questions, knowledgeNodes } from '../../db/schema.bank'
import { requirePermission } from '../../utils/auth'

/** 打标审核队列（内容管理员，content:manage） */
export default defineEventHandler((event) => {
  requirePermission(event, 'content:manage')
  const db = getBankDb()
  const rows = db.select().from(tagSuggestions).where(eq(tagSuggestions.status, 'pending')).all()
  const stemMap = new Map(db.select({ questionId: questions.questionId, stem: questions.stem }).from(questions).all().map((q) => [q.questionId, q.stem]))
  const nameMap = new Map(db.select({ nodeCode: knowledgeNodes.nodeCode, name: knowledgeNodes.name }).from(knowledgeNodes).all().map((n) => [n.nodeCode, n.name]))
  const items = rows.map((r) => ({
    id: r.id,
    questionId: r.questionId,
    stem: stemMap.get(r.questionId) ?? '',
    nodeCode: r.nodeCode,
    nodeName: nameMap.get(r.nodeCode) ?? r.nodeCode,
    role: r.role,
    scope: r.scope,
    kbVersion: r.kbVersion,
    suggestedBy: r.suggestedBy,
    createdAt: r.createdAt,
  }))
  return { items }
})
