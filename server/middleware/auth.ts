/**
 * auth 中间件：从密封会话注入 event.context.auth（user + roles）
 * 角色以会话中（sealed、不可篡改）为准，登录时由 user.db 载入。
 */
import type { AuthContext } from '../utils/auth'

export default defineEventHandler(async (event) => {
  const session = await getUserSession(event)
  const user = session.user ?? null
  const auth: AuthContext = {
    user,
    roles: user?.roles ?? [],
  }
  ;(event.context as unknown as { auth: AuthContext }).auth = auth
})
