import { test, expect } from '@nuxt/test-utils/playwright'
import { url } from '@nuxt/test-utils/e2e'
import type { Page } from '@playwright/test'

// 手机端 device 旅程（验收：检索/刷题/错题复习在 chromium + webkit 通过）
test.use({ viewport: { width: 390, height: 844 } })

async function loginStudent(page: Page) {
  await page.goto(url('/login'))
  await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
  await page.getByTestId('input-username').fill('student')
  await page.getByTestId('input-password').fill('student123')
  await page.getByTestId('btn-submit-login').click()
  await expect(page.getByTestId('nav-username')).toHaveText('student', { timeout: 8000 })
}

test.describe('M6 手机端设备旅程', () => {
  test('检索：首页可检索并查看题卡', async ({ page, goto }) => {
    await goto(url('/'), { waitUntil: 'hydration' })
    await expect(page.getByTestId('question-card').first()).toBeVisible()
    // 年份筛选在移动端仍可用
    await page.getByTestId('filter-year-from').selectOption('2024')
    await page.getByTestId('filter-year-to').selectOption('2024')
    await expect(page.getByTestId('question-card').first()).toContainText('2024_')
  })

  test('刷题：详情页可查看题面/答案', async ({ page, goto }) => {
    await goto(url('/question/2024_1'), { waitUntil: 'hydration' })
    await expect(page.getByTestId('detail-stem')).toBeVisible()
    await page.getByTestId('detail-toggle-answer').click()
    await expect(page.getByTestId('detail-answer')).toBeVisible()
  })

  test('错题复习：登录后个人中心错题本可用', async ({ page }) => {
    await loginStudent(page)
    // 记录一道错题
    await page.goto(url('/question/2024_1'))
    await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
    await page.getByTestId('detail-answer-wrong').click()
    await expect(page.getByTestId('detail-mistake')).toHaveText('已在错题本')

    // 错题复习
    await page.getByTestId('nav-me').click()
    await expect(page.getByTestId('me-list')).toContainText('2024_1')
  })
})
