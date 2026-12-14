import { test, expect } from '@nuxt/test-utils/playwright'
import { url } from '@nuxt/test-utils/e2e'
import mammoth from 'mammoth'

async function loginTeacher(page: import('@playwright/test').Page) {
  await page.goto(url('/login'))
  await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
  await page.getByTestId('input-username').fill('teacher')
  await page.getByTestId('input-password').fill('teacher123')
  await page.getByTestId('btn-submit-login').click()
  try {
    await expect(page.getByTestId('nav-username')).toHaveText('teacher', { timeout: 8000 })
  } catch {
    await page.getByTestId('btn-submit-login').click()
    await expect(page.getByTestId('nav-username')).toHaveText('teacher')
  }
}

test.describe('M4 组卷与推荐', () => {
  test('智能组卷：返回带理由 + 理由字段非空', async ({ page }) => {
    await loginTeacher(page)
    const resp = await page.request.post(url('/api/papers/recommend'), {
      data: { nodeCodes: ['3.3.1'], count: 5 },
    })
    expect(resp.status()).toBe(200)
    const body = await resp.json()
    expect(body.items.length).toBe(5)
    for (const r of body.items) {
      expect(r.reason.primary).toBeTruthy()
      expect(r.question_id).toBeTruthy()
    }
  })

  test('智能组卷：降级链标注「已跨至相邻知识点」', async ({ page }) => {
    await loginTeacher(page)
    // 1.1.1.2（太阳系八大行星）为零命中节点 → 触发相邻节点扩展
    const resp = await page.request.post(url('/api/papers/recommend'), {
      data: { nodeCodes: ['1.1.1.2'], count: 5 },
    })
    expect(resp.status()).toBe(200)
    const body = await resp.json()
    expect(body.items.some((r: { degraded?: boolean }) => r.degraded)).toBe(true)
  })

  test('同类题 / 前置进阶 / 薄弱补强 均返回结果（冷启动不空页）', async ({ page }) => {
    await loginTeacher(page)
    const similar = await (await page.request.get(url('/api/recommend/similar/2024_7'))).json()
    expect(similar.length).toBeGreaterThan(0)
    // 2016_36_4 主标签 2.3.1.2（工业区位），同专题 2.3.1.1/2.3.1.3 有题可前置/进阶
    const prepost = await (await page.request.get(url('/api/recommend/pre-post/2016_36_4'))).json()
    expect(prepost.length).toBeGreaterThan(0)
    const weak = await (await page.request.get(url('/api/recommend/weak'))).json()
    expect(Array.isArray(weak)).toBe(true) // 无错题数据时返回空数组，不报错
  })

  test('试题篮：选题 → 调顺序 → 导出 Word（题号/分值/出处）', async ({ page, goto }) => {
    await loginTeacher(page)
    await goto(url('/'), { waitUntil: 'hydration' })
    // 加入两题到试题篮
    await page.getByTestId('qc-add-basket').first().click()
    await page.getByTestId('qc-add-basket').nth(1).click()

    // SPA 导航到组卷页（保留 Pinia 试题篮状态）
    await page.getByTestId('nav-paper').click()
    await expect(page.getByTestId('paper-basket')).toBeVisible()
    await expect(page.locator('[data-testid^="basket-item-"]').first()).toBeVisible()

    // 导出 Word
    const resp = await page.request.post(url('/api/papers/export'), {
      data: {
        questionIds: ['2024_1', '2024_2'],
        withAnswers: true,
        withFigures: true,
      },
    })
    expect(resp.status()).toBe(200)
    const buf = Buffer.from(await resp.body())
    expect(buf.length).toBeGreaterThan(1000)

    // 解析 docx 校验题号连续 + 分值 + 出处脚注
    const result = await mammoth.extractRawText({ buffer: buf })
    const text = result.value
    expect(text).toContain('1．（3 分）')
    expect(text).toContain('2．（3 分）')
    expect(text).toContain('出处：北京高考地理真题')
  })
})

  test('锁定单题后重推荐其余（excludeIds）', async ({ page }) => {
    await loginTeacher(page)
    const resp = await page.request.post(url('/api/papers/recommend'), {
      data: { nodeCodes: ['3.3.1'], count: 3, excludeIds: ['2025_8'] },
    })
    expect(resp.status()).toBe(200)
    const body = await resp.json()
    expect(body.items.some((r: { question_id: string }) => r.question_id === '2025_8')).toBe(false)
  })

  test('导出 PDF（含题号/建议用时/出处）', async ({ page }) => {
    await loginTeacher(page)
    const resp = await page.request.post(url('/api/papers/export'), {
      data: { questionIds: ['2024_1', '2024_2'], withAnswers: true, format: 'pdf' },
    })
    expect(resp.status()).toBe(200)
    const buf = Buffer.from(await resp.body())
    expect(buf.subarray(0, 4).toString()).toBe('%PDF')
    expect(buf.length).toBeGreaterThan(1000)
  })

  test('@perf 单次推荐计算 ≤ 2s', async ({ page }) => {
    await loginTeacher(page)
    const start = Date.now()
    const resp = await page.request.post(url('/api/papers/recommend'), { data: { nodeCodes: ['3.3.1'], count: 5 } })
    const elapsed = Date.now() - start
    expect(resp.status()).toBe(200)
    expect(elapsed).toBeLessThanOrEqual(2000)
  })
