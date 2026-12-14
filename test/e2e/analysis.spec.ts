import { test, expect } from '@nuxt/test-utils/playwright'
import { url } from '@nuxt/test-utils/e2e'

test.describe('M3 分析与网络', () => {
  test('分析页渲染 + 覆盖度看板分列', async ({ page, goto }) => {
    await goto(url('/analysis'), { waitUntil: 'hydration' })
    await expect(page.getByTestId('analysis-title')).toBeVisible()
    await page.getByTestId('analysis-tab-coverage').click()
    await expect(page.getByTestId('coverage-summary')).toBeVisible()
    // 命中 + 零命中 + 未打标分列
    await expect(page.getByTestId('coverage-zero')).toBeVisible()
    await expect(page.getByTestId('coverage-hot')).toBeVisible()
  })

  test('覆盖度看板数值：命中 + 零命中 = 145 四级节点', async ({ page }) => {
    const resp = await page.request.get(url('/api/stats/coverage'))
    const body = await resp.json()
    expect(body.hitCount + body.zeroHitCount).toBe(145)
    expect(body.untaggedCount).toBe(0)
    // 教程覆盖（验收 2）：教程已绑定 + 待补 = 223 非根节点
    expect(body.tutorialCount + body.tutorialMissingCount).toBe(223)
    // 冷热榜按命中数排序
    expect(body.hot[0].count).toBeGreaterThanOrEqual(body.hot[1].count)
  })

  test('六类热力图接口均可返回数据', async ({ page }) => {
    for (const type of ['node-year', 'theme-year', 'point-year', 'point-type', 'figure-year', 'module-weight']) {
      const resp = await page.request.get(url(`/api/stats/heatmap/${type}?metric=score`))
      expect(resp.status(), type).toBe(200)
      const body = await resp.json()
      expect(body.cells.length, type).toBeGreaterThan(0)
    }
  })

  test('热力图口径切换：分值/题数/占比合计一致', async ({ page }) => {
    // 占比口径：某年各节点占比合计 ≈ 1
    const resp = await page.request.get(url('/api/stats/heatmap/theme-year?metric=ratio'))
    const body = await resp.json()
    const byYear = new Map<number, number>()
    for (const c of body.cells) {
      const y = Number(c.col)
      byYear.set(y, (byYear.get(y) ?? 0) + c.value)
    }
    for (const total of byYear.values()) {
      expect(Math.abs(total - 1)).toBeLessThan(0.01)
    }
  })

  test('热力图单元格下钻（nodeCode × 年份）', async ({ page }) => {
    const hm = await (await page.request.get(url('/api/stats/heatmap/theme-year?metric=score'))).json()
    const cell = hm.cells.find((c: { rowCode?: string }) => c.rowCode)
    expect(cell).toBeTruthy()
    const resp = await page.request.get(url(`/api/questions?nodeCode=${cell.rowCode}&year=${cell.col}&limit=50`))
    const body = await resp.json()
    expect(body.total).toBeGreaterThan(0)
  })

  test('知识关联网络渲染 + 节点/边数据', async ({ page }) => {
    const resp = await page.request.get(url('/api/graph/network?level=2&threshold=2'))
    const body = await resp.json()
    expect(body.nodes.length).toBeGreaterThan(0)
    expect(body.edges.length).toBeGreaterThan(0)
    // 节点有 size（命中频次）、module（颜色）
    expect(body.nodes[0].size).toBeGreaterThan(0)
    expect(body.nodes[0].module).toBeTruthy()
  })

  test('网络按模块过滤后重算', async ({ page }) => {
    const all = await (await page.request.get(url('/api/graph/network?level=2&threshold=2'))).json()
    const filtered = await (await page.request.get(url('/api/graph/network?level=2&threshold=2&module=3'))).json()
    expect(filtered.nodes.length).toBeLessThanOrEqual(all.nodes.length)
    for (const n of filtered.nodes) {
      expect(n.module).toBe('3')
    }
  })

  test('边列表 CSV 导出（需 analysis:export 权限）', async ({ page }) => {
    // researcher 持有 analysis:export；游客无此权限应 403
    await page.goto(url('/login'))
    await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
    await page.getByTestId('input-username').fill('researcher')
    await page.getByTestId('input-password').fill('researcher123')
    await page.getByTestId('btn-submit-login').click()
    await expect(page.getByTestId('nav-username')).toHaveText('researcher', { timeout: 8000 })

    const resp = await page.request.get(url('/api/graph/network.csv?level=2&threshold=2'))
    expect(resp.status()).toBe(200)
    const csv = await resp.text()
    expect(csv.startsWith('source,target,count')).toBe(true)
    expect(csv.trim().split('\n').length).toBeGreaterThan(1)
  })

  test('边列表 CSV 游客越权 403', async ({ page }) => {
    const resp = await page.request.get(url('/api/graph/network.csv?level=2&threshold=2'))
    expect(resp.status()).toBe(403)
  })

  test('网络节点下钻题目清单 + 教程', async ({ page }) => {
    const net = await (await page.request.get(url('/api/graph/network?level=2&threshold=2'))).json()
    const code = net.nodes[0].id
    const resp = await page.request.get(url(`/api/graph/node/${code}`))
    const body = await resp.json()
    expect(body.node.nodeCode).toBe(code)
    expect(Array.isArray(body.questions)).toBe(true)
  })
})

  test('@perf 网络图首次布局 ≤ 5s', async ({ page, goto }) => {
    const start = Date.now()
    await goto(url('/graph'), { waitUntil: 'hydration' })
    await page.locator('canvas').first().waitFor({ timeout: 5000 })
    const elapsed = Date.now() - start
    expect(elapsed).toBeLessThanOrEqual(5000)
  })

  test('@perf 拖拽采样 ≥ 30fps', async ({ page, goto }) => {
    await goto(url('/graph'), { waitUntil: 'hydration' })
    const canvas = page.locator('canvas').first()
    await canvas.waitFor({ timeout: 5000 })
    const box = await canvas.boundingBox()
    if (!box) throw new Error('canvas 无尺寸')
    const cx = box.x + box.width / 2
    const cy = box.y + box.height / 2
    // 采样 1s 帧率，期间持续拖拽
    const fpsPromise = page.evaluate(() => new Promise<number>((resolve) => {
      let frames = 0
      const start = performance.now()
      const tick = () => {
        frames++
        if (performance.now() - start < 1000) requestAnimationFrame(tick)
        else resolve(frames)
      }
      requestAnimationFrame(tick)
    }))
    await page.mouse.move(cx, cy)
    await page.mouse.down()
    for (let i = 1; i <= 30; i++) {
      await page.mouse.move(cx + i * 3, cy + Math.sin(i / 3) * 40, { steps: 2 })
    }
    await page.mouse.up()
    const fps = await fpsPromise
    expect(fps).toBeGreaterThanOrEqual(30)
  })
