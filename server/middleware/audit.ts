/**
 * audit 中间件：注入审计写入器（自动携带当前登录用户 id）。
 * 越权拒绝由 requirePermission 直接写 audit_log；变更类操作经本写入器统一留痕。
 */
import { writeAudit, type AuditEntry } from '../utils/audit'
import { currentUser } from '../utils/auth'

export default defineEventHandler((event) => {
  const audit = (entry: Omit<AuditEntry, 'actorId'> & { actorId?: string | null }) => {
    writeAudit({ ...entry, actorId: entry.actorId ?? currentUser(event)?.id ?? null })
  }
  ;(event.context as unknown as { audit: typeof audit }).audit = audit
})
