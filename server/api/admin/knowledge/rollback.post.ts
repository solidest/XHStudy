import { rollbackKnowledge } from '../../../services/knowledge'
import { requireUser, requirePermission } from '../../../utils/auth'
import { writeAudit } from '../../../utils/audit'

/** 知识体系回滚：恢复到最近一份替换前快照 */
export default defineEventHandler((event) => {
  requirePermission(event, 'content:manage')
  const user = requireUser(event)
  const result = rollbackKnowledge()
  if (result.rolledBack) {
    writeAudit({
      actorId: user.id,
      action: '回滚',
      target: `knowledge:${result.kbVersion ?? ''}`,
      detail: '回滚到替换前快照',
    })
  }
  return result
})
