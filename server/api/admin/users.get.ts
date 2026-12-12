/**
 * 账号列表（系统管理员）：越权访问 403 并写 audit_log。
 */
import { getUserDb } from '../../db/client'
import { users } from '../../db/schema.user'
import { requirePermission } from '../../utils/auth'

export default defineEventHandler((event) => {
  requirePermission(event, 'user:manage')

  const db = getUserDb()
  const list = db
    .select({ id: users.id, username: users.username, nickname: users.nickname })
    .from(users)
    .all()

  return { users: list }
})
