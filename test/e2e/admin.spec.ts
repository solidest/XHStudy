import { test, expect } from '@nuxt/test-utils/playwright'
import { url } from '@nuxt/test-utils/e2e'
import type { Page } from '@playwright/test'

async function login(page: Page, username: string, password: string) {
  await page.goto(url('/login'))
  await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
  await page.getByTestId('input-username').fill(username)
  await page.getByTestId('input-password').fill(password)
  await page.getByTestId('btn-submit-login').click()
  try {
    await expect(page.getByTestId('nav-username')).toHaveText(username, { timeout: 8000 })
  } catch {
    await page.getByTestId('btn-submit-login').click()
    await expect(page.getByTestId('nav-username')).toHaveText(username)
  }
}

async function logout(page: Page) {
  await page.getByTestId('btn-logout').click()
  await expect(page.getByTestId('nav-login')).toBeVisible()
}

test.describe('M5 后台：打标审核 + 审计（验收 14/16）', () => {
  test('教师申报 → 内容管理员审核入库 → 审计留痕', async ({ page, goto }) => {
    // 1. 教师提交打标建议（tag:suggest）
    await login(page, 'teacher', 'teacher123')
    const suggestResp = await page.request.post(url('/api/tag-suggestions'), {
      data: { questionId: '2024_3', nodeCode: '3.3.1', role: 'secondary', scope: 'theme', kbVersion: 'v1.0' },
    })
    expect(suggestResp.status()).toBe(200)
    await logout(page)

    // 2. 内容管理员查看待审队列并审核通过
    await login(page, 'content_admin', 'admin123')
    await goto(url('/admin'), { waitUntil: 'hydration' })
    await expect(page.getByTestId('admin-review-title')).toBeVisible()
    await expect(page.getByTestId('admin-review-item').first()).toContainText('2024_3')
    await page.getByTestId('admin-review-approve').first().click()
    await expect(page.getByTestId('admin-review-empty')).toBeVisible()

    // 3. 审核通过后题目获得次标签 3.3.1
    const detail = await page.request.get(url('/api/questions/2024_3'))
    const detailBody = await detail.json()
    const secondaryCodes = detailBody.tags.filter((t: { role: string }) => t.role === 'secondary').map((t: { nodeCode: string }) => t.nodeCode)
    expect(secondaryCodes).toContain('3.3.1')
    await logout(page)

    // 4. 系统管理员可见审计日志
    await login(page, 'sys_admin', 'admin123')
    await goto(url('/admin'), { waitUntil: 'hydration' })
    await expect(page.getByTestId('admin-audit-title')).toBeVisible()
    await expect(page.getByTestId('admin-audit-row').first()).toBeVisible()
  })
})
