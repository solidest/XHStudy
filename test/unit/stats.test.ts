import { describe, it, expect } from 'vitest'
import { validateYearScoreTotals, HEATMAP_TYPES } from '#server/services/stats'
import type { NodeQuestionYearFact } from '#shared/types'

function fact(node_code: string, year: number, primary_score: number, primary_count = 1): NodeQuestionYearFact {
  return { node_code, year, primary_score, primary_count, coccur_set: [] }
}

describe('stats 校验红线（需求 4.6）', () => {
  it('六类热力图类型齐全', () => {
    expect(HEATMAP_TYPES).toEqual([
      'node-year',
      'theme-year',
      'point-year',
      'point-type',
      'figure-year',
      'module-weight',
    ])
  })

  it('主节点分值合计 == 卷面总分 → ok，差额为 0', () => {
    const facts = [
      fact('1.1', 2024, 40, 4),
      fact('1.2', 2024, 60, 3),
      fact('2.1', 2025, 100, 10),
    ]
    const checks = validateYearScoreTotals(facts, { 2024: 100, 2025: 100 })
    expect(checks).toHaveLength(2)
    expect(checks.find((c) => c.year === 2024)).toMatchObject({ ok: true, diff: 0 })
    expect(checks.find((c) => c.year === 2025)).toMatchObject({ ok: true, diff: 0 })
  })

  it('分值不符 → 阻断并报差额（不静默修正）', () => {
    const facts = [fact('1.1', 2024, 30, 3)]
    const checks = validateYearScoreTotals(facts, { 2024: 100 })
    expect(checks[0]).toMatchObject({ ok: false, expectedTotal: 100, actualTotal: 30, diff: -70 })
  })

  it('某年无任何事实 → 差额为负的卷面总分', () => {
    const checks = validateYearScoreTotals([], { 2024: 100 })
    expect(checks[0]).toMatchObject({ ok: false, actualTotal: 0, diff: -100 })
  })

  it('secondary 不计分值：事实表只含 primary 归属', () => {
    // 一题一计：同一题只归属一个 primary，不重复累加
    const facts = [fact('1.1', 2024, 100, 1)]
    const checks = validateYearScoreTotals(facts, { 2024: 100 })
    expect(checks[0].ok).toBe(true)
  })

  it('未知年份不静默通过（遍历事实年份 ∪ 期望年份）', () => {
    const facts = [fact('1.1', 2024, 100, 1), fact('2.1', 2026, 50, 1)]
    const checks = validateYearScoreTotals(facts, { 2024: 100 })
    expect(checks.find((c) => c.year === 2024)).toMatchObject({ ok: true })
    const unknown = checks.find((c) => c.year === 2026)
    expect(unknown).toMatchObject({ ok: false, expectedTotal: null, actualTotal: 50, diff: 50 })
  })
})
