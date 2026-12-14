import { desc } from 'drizzle-orm'
import { getUserDb } from '../../db/client'
import { auditLog } from '../../db/schema.user'
import { requirePermission } from '../../utils/auth'

/** 审计日志查看（系统管理员，audit:view） */
export default defineEventHandler((event) => {
  requirePermission(event, 'audit:view')
  const db = getUserDb()
  const rows = db.select().from(auditLog).orderBy(desc(auditLog.createdAt)).limit(200).all()
  return { items: rows }
})
