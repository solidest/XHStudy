/**
 * 审计写入（user.db audit_log）
 * 越权拒绝与变更类操作统一经此留痕（详细设计 §5.1 / 验收 8）
 */
import { getUserDb } from '../db/client'
import { auditLog } from '../db/schema.user'
import type { AuditAction } from '#shared/types'

export interface AuditEntry {
  actorId?: string | null
  action: AuditAction
  target?: string | null
  detail?: string | null
}

export function writeAudit(entry: AuditEntry): void {
  try {
    getUserDb()
      .insert(auditLog)
      .values({
        actorId: entry.actorId ?? null,
        action: entry.action,
        target: entry.target ?? null,
        detail: entry.detail ?? null,
        createdAt: new Date().toISOString(),
      })
      .run()
  } catch (err) {
    // 审计失败不阻断主流程，但需留痕排查
    console.error('[audit] 写入失败', err)
  }
}
