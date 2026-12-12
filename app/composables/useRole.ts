/**
 * 前端角色能力（仅用于隐藏 UI，非安全边界）。
 * 真实权限判定一律在服务端（server/middleware + shared/permissions.ts）。
 */
import { hasPermission } from '#shared/permissions'
import type { Permission, PermissionContext } from '#shared/permissions'
import type { Role } from '#shared/types'

export function useRole() {
  const { user, loggedIn } = useUserSession()

  const roles = computed<Role[]>(() => user.value?.roles ?? [])

  const effectiveRoles = computed<Role[]>(() => (roles.value.length ? roles.value : ['guest']))

  const can = (permission: Permission, ctx: PermissionContext = {}) =>
    effectiveRoles.value.some((role) => hasPermission(role, permission, ctx))

  return {
    roles,
    effectiveRoles,
    loggedIn,
    isLoggedIn: loggedIn,
    can,
  }
}
