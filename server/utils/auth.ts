/**
 * 服务端 RBAC 判定（唯一入口）
 * - auth.ts 中间件注入 event.context.auth
 * - 权限判定一律经 shared/permissions.ts 矩阵，禁止散落 if (role === ...)
 * - 越权 403 并写 audit_log（验收 8）
 */
import type { H3Event } from 'h3'
import { hasPermission } from '#shared/permissions'
import type { Permission, PermissionContext } from '#shared/permissions'
import type { Role, SessionUser } from '#shared/types'
import { raiseApiError } from './api-error'
import { writeAudit } from './audit'
import { getSetting } from '../services/settings'

export interface AuthContext {
  user: SessionUser | null
  roles: Role[]
}

function readAuth(event: H3Event): AuthContext {
  const ctx = event.context as unknown as { auth?: AuthContext }
  return ctx.auth ?? { user: null, roles: [] }
}

/** 当前登录用户（未登录为 null） */
export function currentUser(event: H3Event): SessionUser | null {
  return readAuth(event).user
}

/** 当前请求的有效角色集合（未登录视为 guest） */
export function currentRoles(event: H3Event): Role[] {
  const roles = readAuth(event).roles
  return roles.length ? roles : ['guest']
}

/** 是否持有权限（服务端判定，未登录按 guest 处理） */
export function can(
  event: H3Event,
  permission: Permission,
  ctx: PermissionContext = {},
): boolean {
  return currentRoles(event).some((role) => hasPermission(role, permission, ctx))
}

/** 要求登录，否则 401 */
export function requireUser(event: H3Event): SessionUser {
  const user = currentUser(event)
  if (!user) {
    raiseApiError(401, 'UNAUTHORIZED', '请先登录')
  }
  return user
}

/** 要求登录 + personal:use 权限（个人数据端点统一入口：未登录 401，无权限 403） */
export function requirePersonal(event: H3Event): SessionUser {
  const user = requireUser(event)
  requirePermission(event, 'personal:use')
  return user
}

/** 要求权限，否则 403 并写 audit_log（越权拒绝） */
export function requirePermission(event: H3Event, permission: Permission): void {
  if (!can(event, permission)) {
    const user = currentUser(event)
    writeAudit({
      actorId: user?.id ?? null,
      action: '越权拒绝',
      target: getRequestURL(event).pathname,
      detail: `缺少权限 ${permission}`,
    })
    raiseApiError(403, 'FORBIDDEN', `无权限访问（需要 ${permission}）`)
  }
}

/** 当前请求是否可查看答案/解析（游客由后台 guestCanViewAnswers 配置控制，默认可见） */
export function allowAnswer(event: H3Event): boolean {
  const config = useRuntimeConfig()
  const configured = config.guestCanViewAnswers ?? true
  const stored = getSetting('guestCanViewAnswers')
  const guestCanView = stored != null ? stored === 'true' : configured
  return currentRoles(event).some((role) =>
    hasPermission(role, 'answer:view', { guestCanViewAnswers: guestCanView }),
  )
}
