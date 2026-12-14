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

test.describe('M5 内容管理：题目增删改 / 批量打标 / 整版替换（验收 14/16）', () => {
  test('游客解析可见开关：关闭后游客拿不到答案', async ({ page, browser }) => {
    await login(page, 'content_admin', 'admin123')

    // 关闭游客解析可见
    await page.request.post(url('/api/admin/settings'), { data: { guestCanViewAnswers: false } })

    // 游客（独立无会话上下文）请求详情，答案应被剥离
    const guestCtx = await browser.newContext()
    const guestBody = await (await guestCtx.request.get(url('/api/questions/2024_1'))).json()
    await guestCtx.close()
    expect(guestBody.question.answer).toBeNull()

    // 恢复（尽量缩短关闭窗口，避免影响并行用例）
    await page.request.post(url('/api/admin/settings'), { data: { guestCanViewAnswers: true } })
    const on = await (await page.request.get(url('/api/admin/settings'))).json()
    expect(on.guestCanViewAnswers).toBe(true)
  })

  test('题目新增/编辑/删除并留痕', async ({ page }) => {
    await login(page, 'content_admin', 'admin123')

    // 新增
    const createResp = await page.request.post(url('/api/admin/questions'), {
      data: { questionId: '9999_1', year: 2025, paperType: '等级考', questionType: '单选', score: 3, stem: '测试新增题', optionsJson: '["A"]' },
    })
    expect(createResp.status()).toBe(200)
    expect((await createResp.json()).created).toBe(true)

    // 编辑（改题干）
    const editResp = await page.request.post(url('/api/admin/questions'), {
      data: { questionId: '9999_1', year: 2025, paperType: '等级考', questionType: '单选', score: 3, stem: '测试编辑后题干' },
    })
    expect((await editResp.json()).created).toBe(false)

    // 删除
    const delResp = await page.request.delete(url('/api/admin/questions/9999_1'))
    expect(delResp.status()).toBe(200)

    // 审计留痕（sys_admin 可见）
    await logout(page)
    await login(page, 'sys_admin', 'admin123')
    const audit = await (await page.request.get(url('/api/admin/audit'))).json()
    expect(audit.items.some((a: { target: string }) => a.target === 'question:9999_1')).toBe(true)
  })

  test('设置题目关联考点（question_points）', async ({ page }) => {
    await login(page, 'content_admin', 'admin123')
    const resp = await page.request.post(url('/api/admin/questions/2024_3/points'), {
      data: { pointCodes: ['P1', 'P2'] },
    })
    expect(resp.status()).toBe(200)
    const detail = await (await page.request.get(url('/api/questions/2024_3'))).json()
    expect(detail.points.map((p: { pointCode: string }) => p.pointCode)).toContain('P1')
  })

  test('批量打标：主次互斥（同节点不再既是主又是次）', async ({ page }) => {
    await login(page, 'content_admin', 'admin123')
    // 先给 2024_5 打主标签 3.3.1
    await page.request.post(url('/api/admin/questions/batch-tag'), {
      data: { questionIds: ['2024_5'], nodeCode: '3.3.1', role: 'primary', kbVersion: 'v1.0' },
    })
    // 再试图给同一题打次标签 3.3.1 → 应被跳过（主次互斥）
    const resp = await page.request.post(url('/api/admin/questions/batch-tag'), {
      data: { questionIds: ['2024_5'], nodeCode: '3.3.1', role: 'secondary', kbVersion: 'v1.0' },
    })
    expect((await resp.json()).applied).toBe(0)
    const detail = await (await page.request.get(url('/api/questions/2024_5'))).json()
    const nodeRoles = detail.tags.filter((t: { nodeCode: string }) => t.nodeCode === '3.3.1').map((t: { role: string }) => t.role)
    expect(nodeRoles).toEqual(['primary'])
  })

  test('批量打标：一组题统一打次标签', async ({ page }) => {
    await login(page, 'content_admin', 'admin123')
    const resp = await page.request.post(url('/api/admin/questions/batch-tag'), {
      data: { questionIds: ['2024_1', '2024_2'], nodeCode: '2.3.1.2', role: 'secondary', kbVersion: 'v1.0' },
    })
    expect(resp.status()).toBe(200)
    const body = await resp.json()
    expect(body.applied).toBe(2)

    const detail = await (await page.request.get(url('/api/questions/2024_1'))).json()
    expect(detail.tags.filter((t: { role: string }) => t.role === 'secondary').map((t: { nodeCode: string }) => t.nodeCode)).toContain('2.3.1.2')
  })

  test('知识体系整版替换：四类差异确认 + 回滚', async ({ page }) => {
    await login(page, 'content_admin', 'admin123')

    // 取当前全量节点
    const nodes = (await (await page.request.get(url('/api/admin/knowledge/nodes'))).json()).nodes as Array<Record<string, unknown>>
    // 改名 3.3.1 + 新增一个四级节点
    const newNodes = nodes.map((n) => (n.nodeCode === '3.3.1' ? { ...n, name: '天气系统（改）' } : n))
    newNodes.push({ nodeCode: '3.3.1.99', name: '测试新增节点', level: 4, parentCode: '3.3.1', moduleCode: '3' })

    // 1. 差异预览
    const preview = await page.request.post(url('/api/admin/knowledge/replace'), { data: { nodes: newNodes, kbVersion: 'v2', apply: false } })
    const diff = (await preview.json()).diff
    expect(diff.added).toContain('3.3.1.99')
    expect(diff.renamed.some((r: { code: string }) => r.code === '3.3.1')).toBe(true)

    // 2. 应用
    const apply = await page.request.post(url('/api/admin/knowledge/replace'), { data: { nodes: newNodes, kbVersion: 'v2', apply: true } })
    expect((await apply.json()).applied).toBe(true)

    // 3. 回滚
    const rollback = await page.request.post(url('/api/admin/knowledge/rollback'))
    expect((await rollback.json()).rolledBack).toBe(true)

    // 4. 回滚后 3.3.1.99 不再存在
    const after = (await (await page.request.get(url('/api/admin/knowledge/nodes'))).json()).nodes as Array<{ nodeCode: string }>
    expect(after.some((n) => n.nodeCode === '3.3.1.99')).toBe(false)
  })
})
