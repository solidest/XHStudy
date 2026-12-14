import { test, expect } from '@nuxt/test-utils/playwright'
import { url } from '@nuxt/test-utils/e2e'
import AxeBuilder from '@axe-core/playwright'

// 发布前可访问性扫描（M6）：关键页 WCAG 2.1 AA，阻断 critical/serious 违规
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']

async function scan(page: import('@playwright/test').Page, path: string) {
  await page.goto(url(path), { waitUntil: 'networkidle' })
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
  return results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')
}

test.describe('M6 可访问性（WCAG 2.1 AA）', () => {
  test('检索首页无严重可访问性违规', async ({ page }) => {
    const serious = await scan(page, '/')
    expect(serious.map((v) => `${v.id}: ${v.help}`)).toEqual([])
  })

  test('题目详情页无严重可访问性违规', async ({ page }) => {
    const serious = await scan(page, '/question/2024_1')
    expect(serious.map((v) => `${v.id}: ${v.help}`)).toEqual([])
  })

  test('分析页无严重可访问性违规', async ({ page }) => {
    const serious = await scan(page, '/analysis')
    expect(serious.map((v) => `${v.id}: ${v.help}`)).toEqual([])
  })
})
