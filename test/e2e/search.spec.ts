import { test, expect } from '@nuxt/test-utils/playwright'
import { url } from '@nuxt/test-utils/e2e'

test.describe('M2 检索与详情', () => {
  test('检索页初始显示全部题数', async ({ page, goto }) => {
    await goto(url('/'), { waitUntil: 'hydration' })
    await expect(page.getByTestId('search-count')).toContainText('267')
  })

  test('检索结果展示插图（单题 + 题组共享图 + 点击放大）', async ({ page, goto }) => {
    await goto(url('/'), { waitUntil: 'hydration' })
    await page.getByTestId('filter-year-from').selectOption('2019')
    await page.getByTestId('filter-year-to').selectOption('2019')
    // 题组卡片显示共享插图（图挂在组内首个成员上，全组共享）
    await expect(page.getByTestId('group-figures').first()).toBeVisible()
    // 单题卡片显示自身插图
    await expect(page.getByTestId('qc-figures').first()).toBeVisible()
    // 点击插图放大（figure-zoom 遮罩出现）
    await page.getByTestId('group-figures').first().locator('img').click()
    await expect(page.getByTestId('figure-zoom')).toBeVisible()
    await page.getByTestId('figure-zoom').click()
    await expect(page.getByTestId('figure-zoom')).toHaveCount(0)
  })

  test('年份筛选命中数随条件变化', async ({ page, goto }) => {
    await goto(url('/'), { waitUntil: 'hydration' })
    await expect(page.getByTestId('search-count')).toContainText('267')
    await page.getByTestId('filter-year-from').selectOption('2024')
    await page.getByTestId('filter-year-to').selectOption('2024')
    await expect(page.getByTestId('search-count')).toContainText('27')
  })

  test('体系树选中上级节点反查命中题', async ({ page, goto }) => {
    await goto(url('/'), { waitUntil: 'hydration' })
    await expect(page.getByTestId('search-count')).toContainText('267')
    await page.getByTestId('tree-toggle-3.3').click()
    await page.getByTestId('tree-node-3.3.1').click()
    await expect(page.getByTestId('search-count')).not.toContainText('267')
    await expect(page.getByTestId('question-card').first()).toBeVisible()
  })

  test('空结果给出放宽建议', async ({ page, goto }) => {
    await goto(url('/'), { waitUntil: 'hydration' })
    await expect(page.getByTestId('search-count')).toContainText('267')
    await page.getByTestId('search-input').fill('zzz不存在的检索词zzz')
    await expect(page.getByTestId('search-empty')).toBeVisible()
  })

  test('全文关键词命中题干/解析', async ({ page, goto }) => {
    await goto(url('/'), { waitUntil: 'hydration' })
    await expect(page.getByTestId('search-count')).toContainText('267')
    await page.getByTestId('search-input').fill('气压')
    await expect(page.getByTestId('search-count')).not.toContainText('267')
    await expect(page.getByTestId('question-card').first()).toBeVisible()
  })

  test('详情页显示题面/答案/标签', async ({ page, goto }) => {
    await goto(url('/question/2024_1'), { waitUntil: 'hydration' })
    await expect(page.getByTestId('detail-id')).toHaveText('2024_1')
    await expect(page.getByTestId('detail-stem')).toBeVisible()
    await page.getByTestId('detail-toggle-answer').click()
    await expect(page.getByTestId('detail-answer')).toBeVisible()
    await expect(page.getByTestId('detail-primary-tags')).toBeVisible()
  })

  test('题组子题继承共享材料与插图', async ({ page, goto }) => {
    // 2019_2 是题组 2019_1_2 的成员，共享材料 + 图1（图挂在 2019_1 上）
    await goto(url('/question/2019_2'), { waitUntil: 'hydration' })
    await expect(page.getByTestId('detail-id')).toHaveText('2019_2')
    await expect(page.getByTestId('detail-material')).toContainText('点亮中国')
    await expect(page.getByTestId('detail-figures')).toBeVisible()
  })

  test('题组聚合展示成员（材料不重复）', async ({ page, goto }) => {
    await goto(url('/question/2024_1'), { waitUntil: 'hydration' })
    await expect(page.getByTestId('detail-id')).toHaveText('2024_1')
    await expect(page.getByTestId('detail-group')).toBeVisible()
    await expect(page.getByTestId('group-member-2024_2')).toBeVisible()
    await expect(page.getByTestId('group-member-2024_3')).toBeVisible()
  })
})

  test('题号定位：第 16(3) 题带出题组整体', async ({ page, goto }) => {
    await goto(url('/'), { waitUntil: 'hydration' })
    await expect(page.getByTestId('search-count')).toContainText('267')
    await page.getByTestId('filter-question-no').fill('第 16(3) 题')
    await page.getByTestId('filter-question-no').blur()
    // 题组整体检回：16(1)+16(2)+16(3) × 6 年 = 18
    await expect(page.getByTestId('search-count')).toContainText('18')
  })

  test('三维组合检索：节点 × 年份区间 × 难度', async ({ page, goto }) => {
    await goto(url('/'), { waitUntil: 'hydration' })
    await expect(page.getByTestId('search-count')).toContainText('267')
    await page.getByTestId('tree-toggle-3.3').click()
    await page.getByTestId('tree-node-3.3.1').click()
    await page.getByTestId('filter-year-from').selectOption('2020')
    await page.getByTestId('filter-year-to').selectOption('2025')
    await page.getByTestId('filter-more-toggle').click()
    await page.getByTestId('filter-difficulty').selectOption('中')
    // 组合后命中数应显著收敛（小于节点单维度命中数）
    await expect(page.getByTestId('search-count')).not.toContainText('267')
    await expect(page.getByTestId('question-card').first()).toBeVisible()
  })

  test('登录态关键词检索走 FTS5 路径', async ({ page, goto }) => {
    await goto(url('/login'), { waitUntil: 'hydration' })
    await page.getByTestId('input-username').fill('student')
    await page.getByTestId('input-password').fill('student123')
    await page.getByTestId('btn-submit-login').click()
    await expect(page.getByTestId('nav-username')).toHaveText('student')
    await goto(url('/'), { waitUntil: 'hydration' })
    await page.getByTestId('search-input').fill('气压')
    await expect(page.getByTestId('search-count')).not.toContainText('267')
  })

  test('反查题号集合与检索一致（唯一无遗漏）', async ({ page }) => {
    const r1 = await page.request.get(url('/api/knowledge/nodes/3.3.1/questions'))
    const b1 = await r1.json()
    const expected = new Set(b1.questions.map((q: { questionId: string }) => q.questionId))
    const r2 = await page.request.get(url('/api/questions?nodeCode=3.3.1&limit=200'))
    const b2 = await r2.json()
    const actual = new Set(b2.items.map((i: { questionId: string }) => i.questionId))
    expect(actual).toEqual(expected)
  })

  test('@perf 检索响应 ≤ 1s', async ({ page }) => {
    const start = Date.now()
    const resp = await page.request.get(url('/api/questions?year=2024'))
    const elapsed = Date.now() - start
    expect(resp.status()).toBe(200)
    expect(elapsed).toBeLessThanOrEqual(1000)
  })

  test('@perf 首页 LCP ≤ 2s', async ({ page, goto }) => {
    await goto(url('/'), { waitUntil: 'hydration' })
    const lcp = await page.evaluate(() => new Promise<number>((resolve) => {
      let resolved = false
      const done = (v: number) => { if (!resolved) { resolved = true; resolve(v) } }
      new PerformanceObserver((list) => {
        const entries = list.getEntries()
        if (entries.length) done(entries[entries.length - 1]!.startTime)
      }).observe({ type: 'largest-contentful-paint', buffered: true })
      setTimeout(() => done(99999), 3000)
    }))
    expect(lcp).toBeLessThanOrEqual(2000)
  })
