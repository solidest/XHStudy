/**
 * 角色 → 权限矩阵（唯一真源）
 * 与《需求规格说明书》V1.7 §5.10 逐条一致，与《软件详细设计说明书》V1.0 §5.2 对齐。
 *
 * 红线：
 * - 权限判定一律服务端（本文件 + Nitro 中间件），前端 useRole 只隐藏 UI
 * - 禁止散落 `if (role === 'teacher')`，一律经 hasPermission() 判定
 * - 个人数据强隔离 `where userId = ctx.user.id`
 */
import type { Role } from './types'

export const PERMISSIONS = [
  /** 检索 / 查看题目与统计图表 */
  'question:view',
  /** 解析/答案可见（游客由后台配置控制，默认可见） */
  'answer:view',
  /** 个人数据（收藏/错题/作答/提醒/个性化推荐），仅本人 */
  'personal:use',
  /** 组卷预览（教研员只读） */
  'paper:view',
  /** 组卷导出（Word/PDF） */
  'paper:export',
  /** 智能组卷推荐 */
  'paper:recommend',
  /** 批量打标申报（提交后由内容管理员审核） */
  'tag:suggest',
  /** 分析结果导出表格 */
  'analysis:export',
  /** 题库 / 知识体系 / 教程 增删改 */
  'content:manage',
  /** 账号与角色分配 */
  'user:manage',
  /** 审计日志查看 */
  'audit:view',
] as const

export type Permission = (typeof PERMISSIONS)[number]

/**
 * 静态矩阵：每个角色固定持有的权限。
 * 注：游客的「解析可见」为可配置项，不在静态矩阵中，由 canViewAnswers() 结合后台设置判定。
 */
export const ROLE_PERMISSIONS: Record<Role, ReadonlySet<Permission>> = {
  guest: new Set<Permission>(['question:view']),
  student: new Set<Permission>(['question:view', 'answer:view', 'personal:use']),
  teacher: new Set<Permission>([
    'question:view',
    'answer:view',
    'personal:use',
    'paper:view',
    'paper:export',
    'paper:recommend',
    'tag:suggest',
  ]),
  researcher: new Set<Permission>(['question:view', 'answer:view', 'paper:view', 'analysis:export']),
  content_admin: new Set<Permission>([
    'question:view',
    'answer:view',
    'paper:view',
    'paper:export',
    'paper:recommend',
    'analysis:export',
    'content:manage',
  ]),
  sys_admin: new Set<Permission>(['question:view', 'answer:view', 'user:manage', 'audit:view']),
}

export interface PermissionContext {
  /** 游客能否查看解析/答案（后台配置，默认 true） */
  guestCanViewAnswers?: boolean
}

/**
 * 判定某角色是否持有某权限。
 * 游客的 answer:view 由后台配置控制（默认可见，需求 5.10）。
 */
export function hasPermission(
  role: Role,
  permission: Permission,
  ctx: PermissionContext = {},
): boolean {
  if (permission === 'answer:view' && role === 'guest') {
    return ctx.guestCanViewAnswers ?? true
  }
  return ROLE_PERMISSIONS[role].has(permission)
}

/** 一次性校验多个权限（全部满足才返回 true） */
export function hasAllPermissions(
  role: Role,
  permissions: Permission[],
  ctx: PermissionContext = {},
): boolean {
  return permissions.every((p) => hasPermission(role, p, ctx))
}

/** 判定游客解析可见性（后台可关，默认可见） */
export function canViewAnswers(role: Role, ctx: PermissionContext = {}): boolean {
  return hasPermission(role, 'answer:view', ctx)
}
