import { test, expect } from '@nuxt/test-utils/playwright'
import { url } from '@nuxt/test-utils/e2e'
import type { Page } from '@playwright/test'

async function loginStudent(page: Page) {
  await page.goto(url('/login'))
  await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
  await page.getByTestId('input-username').fill('student')
  await page.getByTestId('input-password').fill('student123')
  await page.getByTestId('btn-submit-login').click()
  try {
    await expect(page.getByTestId('nav-username')).toHaveText('student', { timeout: 8000 })
  } catch {
    await page.getByTestId('btn-submit-login').click()
    await expect(page.getByTestId('nav-username')).toHaveText('student')
  }
}

test.describe('M5 个人中心（验收 13）', () => {
  test('收藏/错题/作答 在个人中心可见且强隔离', async ({ page, goto }) => {
    await loginStudent(page)

    // 详情页个人交互
    await goto(url('/question/2024_1'), { waitUntil: 'hydration' })
    await expect(page.getByTestId('detail-personal')).toBeVisible()
    await page.getByTestId('detail-favorite').click()
    await expect(page.getByTestId('detail-favorite')).toHaveText('已收藏')
    await page.getByTestId('detail-answer-wrong').click()
    await expect(page.getByTestId('detail-answered')).toBeVisible()
    await expect(page.getByTestId('detail-mistake')).toHaveText('已在错题本')

    // 个人中心列表
    await page.getByTestId('nav-me').click()
    await expect(page.getByTestId('me-title')).toBeVisible()
    await expect(page.getByTestId('me-tab-mistakes')).toBeVisible()
    // 错题本默认选中，应含 2024_1
    await expect(page.getByTestId('me-list')).toContainText('2024_1')

    // 收藏 tab
    await page.getByTestId('me-tab-favorites').click()
    await expect(page.getByTestId('me-list')).toContainText('2024_1')

    // 作答 tab（并行用例可能向同一 student 写入其他作答，仅断言包含而非首位）
    await page.getByTestId('me-tab-answers').click()
    await expect(page.getByTestId('me-list')).toContainText('2024_1')
  })

  test('个人数据强隔离：教师作答列表不含学生数据', async ({ page, goto }) => {
    // student 先作答
    await loginStudent(page)
    await goto(url('/question/2024_1'), { waitUntil: 'hydration' })
    await page.getByTestId('detail-answer-right').click()
    await expect(page.getByTestId('detail-answered')).toBeVisible()
    await page.getByTestId('btn-logout').click()
    await expect(page.getByTestId('nav-login')).toBeVisible()

    // teacher 登录后作答记录为空（强隔离，不含学生作答）
    await page.getByTestId('nav-login').click()
    await page.getByTestId('input-username').fill('teacher')
    await page.getByTestId('input-password').fill('teacher123')
    await page.getByTestId('btn-submit-login').click()
    try {
      await expect(page.getByTestId('nav-username')).toHaveText('teacher', { timeout: 8000 })
    } catch {
      await page.getByTestId('btn-submit-login').click()
      await expect(page.getByTestId('nav-username')).toHaveText('teacher')
    }
    const resp = await page.request.get(url('/api/me/answers'))
    expect(resp.status()).toBe(200)
    const body = await resp.json()
    expect(body.items).toHaveLength(0)
  })
})

test.describe('M5 难度回填（验收 13）', () => {
  test('30 条作答 / 10 账号达标后自动切换系统难度', async ({ browser }) => {
    // 单上下文顺序登录 10 个学生，各作答 3 次（共 30 条），平均得分率 0.8 → 难度 0.2 → 易
    const context = await browser.newContext()
    for (let i = 1; i <= 10; i++) {
      const username = i === 1 ? 'student' : `student${i}`
      const login = await context.request.post(url('/api/auth/login'), { data: { username, password: 'student123' } })
      expect(login.status()).toBe(200)
      for (let k = 0; k < 3; k++) {
        const resp = await context.request.post(url('/api/me/answers'), { data: { questionId: '2024_1', respondedAnswer: 'A', scoreRate: 0.8 } })
        expect(resp.status()).toBe(200)
      }
    }

    // 达标后系统难度已写入，详情返回 source=system + 计算时点
    const detail = await (await context.request.get(url('/api/questions/2024_1'))).json()
    await context.close()
    expect(detail.difficulty.source).toBe('system')
    expect(detail.difficulty.level).toBe('易')
    expect(detail.difficulty.calcAt).toBeTruthy()
  })

  test('未达标（<10 账号）保持人工初判', async ({ browser }) => {
    // 单个账号作答不触发系统难度
    const context = await browser.newContext()
    await context.request.post(url('/api/auth/login'), { data: { username: 'student', password: 'student123' } })
    await context.request.post(url('/api/me/answers'), { data: { questionId: '2024_2', respondedAnswer: 'B', scoreRate: 0.5 } })
    const detail = await (await context.request.get(url('/api/questions/2024_2'))).json()
    await context.close()
    expect(detail.difficulty.source).toBe('manual')
  })
})

test.describe('M5 个人端点权限（验收 13 红线）', () => {
  test('researcher 无 personal:use，调 /api/me 返回 403', async ({ page }) => {
    await page.goto(url('/login'))
  await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
    await page.getByTestId('input-username').fill('researcher')
    await page.getByTestId('input-password').fill('researcher123')
    await page.getByTestId('btn-submit-login').click()
    try {
      await expect(page.getByTestId('nav-username')).toHaveText('researcher', { timeout: 8000 })
    } catch {
      await page.getByTestId('btn-submit-login').click()
      await expect(page.getByTestId('nav-username')).toHaveText('researcher')
    }
    const resp = await page.request.get(url('/api/me/favorites'))
    expect(resp.status()).toBe(403)
  })
})
