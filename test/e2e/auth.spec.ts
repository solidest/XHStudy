import { resolve } from 'node:path'
import { test, expect } from '@nuxt/test-utils/playwright'
import { url } from '@nuxt/test-utils/e2e'
import type { Page } from '@playwright/test'

interface SeedAccount {
  username: string
  password: string
  roleLabel: string
  userId: string
}

const ACCOUNTS: Record<string, SeedAccount> = {
  student: { username: 'student', password: 'student123', roleLabel: '学生', userId: 'u_student' },
  student2: { username: 'student2', password: 'student123', roleLabel: '学生', userId: 'u_student2' },
  teacher: { username: 'teacher', password: 'teacher123', roleLabel: '教师', userId: 'u_teacher' },
  researcher: { username: 'researcher', password: 'researcher123', roleLabel: '教研员', userId: 'u_researcher' },
  content_admin: { username: 'content_admin', password: 'admin123', roleLabel: '内容管理员', userId: 'u_content_admin' },
  sys_admin: { username: 'sys_admin', password: 'admin123', roleLabel: '系统管理员', userId: 'u_sys_admin' },
}

async function login(page: Page, account: SeedAccount) {
  await page.goto(url('/login'))
  await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
  await page.getByTestId('input-username').fill(account.username)
  await page.getByTestId('input-password').fill(account.password)
  await page.getByTestId('btn-submit-login').click()
  try {
    await expect(page.getByTestId('nav-username')).toHaveText(account.username, { timeout: 8000 })
  } catch {
    // 并行负载下 scrypt 校验偶发超时，重试一次
    await page.getByTestId('btn-submit-login').click()
    await expect(page.getByTestId('nav-username')).toHaveText(account.username)
  }
}

test.describe('M0 骨架：认证与权限（验收 8 前置）', () => {
  test('游客免登可见范围正确（data-testid 规范样例）', async ({ page }) => {
    await page.goto(url('/'))
    // data-testid 定位契约：稳定 testid，而非 text=/DOM 结构
    await expect(page.getByTestId('app-brand')).toContainText('小黑学地理')
    await expect(page.getByTestId('nav-home')).toBeVisible()
    await expect(page.getByTestId('nav-analysis')).toBeVisible()
    await expect(page.getByTestId('nav-login')).toBeVisible()
    await expect(page.getByTestId('role-badge')).toHaveAttribute('data-role', 'guest')
    // 游客不可见：组卷 / 个人 / 后台
    await expect(page.getByTestId('nav-paper')).toHaveCount(0)
    await expect(page.getByTestId('nav-me')).toHaveCount(0)
    await expect(page.getByTestId('nav-admin')).toHaveCount(0)
  })

  const navMatrix: Record<string, { me: boolean; paper: boolean; admin: boolean }> = {
    student: { me: true, paper: false, admin: false },
    teacher: { me: true, paper: true, admin: false },
    // 教研员有 paper:view（只读组卷），可见「组卷」入口
    researcher: { me: false, paper: true, admin: false },
    content_admin: { me: false, paper: true, admin: true },
    sys_admin: { me: false, paper: false, admin: true },
  }

  for (const [role, expectNav] of Object.entries(navMatrix)) {
    test(`${role} 登录后 UI 可见范围正确`, async ({ page }) => {
      const account = ACCOUNTS[role]!
      await login(page, account)
      await expect(page.getByTestId('role-badge')).toContainText(account.roleLabel)
      await expect(page.getByTestId('nav-username')).toHaveText(account.username)

      if (expectNav.me) {
        await expect(page.getByTestId('nav-me')).toBeVisible()
      } else {
        await expect(page.getByTestId('nav-me')).toHaveCount(0)
      }
      if (expectNav.paper) {
        await expect(page.getByTestId('nav-paper')).toBeVisible()
      } else {
        await expect(page.getByTestId('nav-paper')).toHaveCount(0)
      }
      if (expectNav.admin) {
        await expect(page.getByTestId('nav-admin')).toBeVisible()
      } else {
        await expect(page.getByTestId('nav-admin')).toHaveCount(0)
      }
      // 登录态不再显示「登录」入口
      await expect(page.getByTestId('nav-login')).toHaveCount(0)
    })
  }

  test('学生个人数据页面对本人可见', async ({ page }) => {
    await login(page, ACCOUNTS.student!)
    await page.goto(url('/me'))
    await expect(page.getByTestId('me-title')).toBeVisible()
    await expect(page.getByTestId('me-username')).toHaveText('student')
    await expect(page.getByTestId('stat-favorites')).toBeVisible()
  })

  test('个人数据强隔离：/api/me 仅返回本人数据（教师不可见学生）', async ({ page }) => {
    await login(page, ACCOUNTS.teacher!)
    const resp = await page.request.get(url('/api/me'))
    expect(resp.status()).toBe(200)
    const body = await resp.json()
    expect(body.user.id).toBe('u_teacher')
    expect(body.user.username).toBe('teacher')
    // 无任何他人（学生）数据字段
    expect(JSON.stringify(body)).not.toContain('u_student')
  })

  test('越权请求返回 403 且 audit_log 新增记录', async ({ page }) => {
    await login(page, ACCOUNTS.student!)
    const resp = await page.request.get(url('/api/admin/users'))
    expect(resp.status()).toBe(403)

    // 审计留痕：演练库 audit_log 新增「越权拒绝」
    const { default: Database } = await import('better-sqlite3')
    const db = new Database(resolve(process.cwd(), '.test-tmp', 'user.db'), { readonly: true })
    const row = db
      .prepare("SELECT * FROM audit_log WHERE action = '越权拒绝' AND target LIKE '%/api/admin/users' ORDER BY id DESC LIMIT 1")
      .get() as { actor_id: string } | undefined
    db.close()
    expect(row, '越权应写 audit_log').toBeTruthy()
    expect(row!.actor_id).toBe('u_student')
  })

  test('系统管理员可访问账号列表（正向对照）', async ({ page }) => {
    await login(page, ACCOUNTS.sys_admin!)
    const resp = await page.request.get(url('/api/admin/users'))
    expect(resp.status()).toBe(200)
    const body = await resp.json()
    expect(body.users.length).toBeGreaterThanOrEqual(6)
  })
})
