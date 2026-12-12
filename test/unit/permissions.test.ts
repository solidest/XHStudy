import { describe, it, expect } from 'vitest'
import { ROLE_PERMISSIONS, hasPermission, canViewAnswers, PERMISSIONS } from '#shared/permissions'
import { ROLES, ROLE_LABELS } from '#shared/types'

/**
 * 权限矩阵与《需求规格说明书》V1.7 §5.10 逐条核对。
 * 每一条断言对应需求表的一格，改动矩阵必须同步本测试与 CLAUDE.md / 详细设计 §5.2。
 */
describe('角色权限矩阵（需求 5.10）', () => {
  it('六个角色与标签齐全', () => {
    expect(ROLES).toEqual(['guest', 'student', 'teacher', 'researcher', 'content_admin', 'sys_admin'])
    expect(ROLE_LABELS).toEqual({
      guest: '游客',
      student: '学生',
      teacher: '教师',
      researcher: '教研员',
      content_admin: '内容管理员',
      sys_admin: '系统管理员',
    })
    expect(PERMISSIONS).toContain('question:view')
    expect(PERMISSIONS).toContain('answer:view')
    expect(PERMISSIONS).toContain('user:manage')
    expect(PERMISSIONS).toContain('audit:view')
  })

  it('检索/查看/统计：所有角色 ✅', () => {
    for (const role of ROLES) {
      expect(hasPermission(role, 'question:view'), `${role} 应可检索查看`).toBe(true)
    }
  })

  it('解析可见：游客由后台配置控制（默认可见），其余角色 ✅', () => {
    // 游客默认可见
    expect(hasPermission('guest', 'answer:view')).toBe(true)
    expect(canViewAnswers('guest')).toBe(true)
    // 后台可关闭
    expect(hasPermission('guest', 'answer:view', { guestCanViewAnswers: false })).toBe(false)
    expect(canViewAnswers('guest', { guestCanViewAnswers: false })).toBe(false)
    // 其余角色恒可见
    for (const role of ['student', 'teacher', 'researcher', 'content_admin', 'sys_admin'] as const) {
      expect(hasPermission(role, 'answer:view'), `${role} 应可见解析`).toBe(true)
    }
  })

  it('个人数据：仅学生、教师 ✅', () => {
    expect(hasPermission('student', 'personal:use')).toBe(true)
    expect(hasPermission('teacher', 'personal:use')).toBe(true)
    for (const role of ['guest', 'researcher', 'content_admin', 'sys_admin'] as const) {
      expect(hasPermission(role, 'personal:use'), `${role} 不应有个人数据`).toBe(false)
    }
  })

  it('组卷导出：教师、内容管理员 ✅；教研员只读（paper:view）', () => {
    expect(hasPermission('teacher', 'paper:export')).toBe(true)
    expect(hasPermission('content_admin', 'paper:export')).toBe(true)
    expect(hasPermission('researcher', 'paper:view')).toBe(true) // 只读
    expect(hasPermission('researcher', 'paper:export')).toBe(false)
    for (const role of ['guest', 'student', 'sys_admin'] as const) {
      expect(hasPermission(role, 'paper:export'), `${role} 不应组卷导出`).toBe(false)
    }
  })

  it('智能组卷：教师、内容管理员 ✅', () => {
    expect(hasPermission('teacher', 'paper:recommend')).toBe(true)
    expect(hasPermission('content_admin', 'paper:recommend')).toBe(true)
    for (const role of ['guest', 'student', 'researcher', 'sys_admin'] as const) {
      expect(hasPermission(role, 'paper:recommend'), `${role} 不应智能组卷`).toBe(false)
    }
  })

  it('打标申报：仅教师 ✅', () => {
    expect(hasPermission('teacher', 'tag:suggest')).toBe(true)
    for (const role of ['guest', 'student', 'researcher', 'content_admin', 'sys_admin'] as const) {
      expect(hasPermission(role, 'tag:suggest'), `${role} 不应打标申报`).toBe(false)
    }
  })

  it('分析导出表格：教研员、内容管理员 ✅（教师按需求 5.10 无此项）', () => {
    for (const role of ['researcher', 'content_admin'] as const) {
      expect(hasPermission(role, 'analysis:export'), `${role} 应导出分析表`).toBe(true)
    }
    for (const role of ['guest', 'student', 'teacher', 'sys_admin'] as const) {
      expect(hasPermission(role, 'analysis:export'), `${role} 不应导出分析表`).toBe(false)
    }
  })

  it('题库/体系/教程增删改：仅内容管理员 ✅', () => {
    expect(hasPermission('content_admin', 'content:manage')).toBe(true)
    for (const role of ['guest', 'student', 'teacher', 'researcher', 'sys_admin'] as const) {
      expect(hasPermission(role, 'content:manage'), `${role} 不应增删改内容`).toBe(false)
    }
  })

  it('账号角色分配 + 审计查看：仅系统管理员 ✅', () => {
    expect(hasPermission('sys_admin', 'user:manage')).toBe(true)
    expect(hasPermission('sys_admin', 'audit:view')).toBe(true)
    for (const role of ['guest', 'student', 'teacher', 'researcher', 'content_admin'] as const) {
      expect(hasPermission(role, 'user:manage'), `${role} 不应分配账号`).toBe(false)
      expect(hasPermission(role, 'audit:view'), `${role} 不应查看审计`).toBe(false)
    }
  })

  it('矩阵集合与 ROLE_PERMISSIONS 一一对应（无越界权限）', () => {
    const allowed = new Set(PERMISSIONS)
    for (const role of ROLES) {
      for (const p of ROLE_PERMISSIONS[role]) {
        expect(allowed.has(p), `${role} 的 ${p} 应在 PERMISSIONS 中`).toBe(true)
      }
    }
  })
})
