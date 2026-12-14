import { describe, it, expect } from 'vitest'
import { aggregateFacts } from '#server/services/stats'
import golden from '../fixtures/labeled-golden.json'

/**
 * 黄金标注集快照比对（技术栈 §4.4 / M3 验收⑤）：
 * 聚合口径（一题一计、共现按题组、secondary-only 源节点）改动时，本测试必须同步更新。
 */
describe('stats 黄金标注集快照', () => {
  it('aggregateFacts 口径与黄金标注集一致', () => {
    const fixture = golden.fixture
    const facts = aggregateFacts(
      fixture.primaryRows as never[],
      fixture.allTags as never[],
      fixture.groups as never[],
    )
    expect(facts).toEqual(golden.facts)
  })

  it('分值/题数只归 primary（一题一计），secondary 不计分值', () => {
    const fixture = golden.fixture
    const facts = aggregateFacts(
      fixture.primaryRows as never[],
      fixture.allTags as never[],
      fixture.groups as never[],
    )
    // 2.2 只作 secondary，primary_score 应为 0、primary_count 为 0
    const secondaryOnly = facts.find((f) => f.node_code === '2.2' && f.year === 2023)
    expect(secondaryOnly).toMatchObject({ primary_score: 0, primary_count: 0 })
  })

  it('共现按题组计 1 次（同组两节点同现）', () => {
    const fixture = golden.fixture
    const facts = aggregateFacts(
      fixture.primaryRows as never[],
      fixture.allTags as never[],
      fixture.groups as never[],
    )
    const n11 = facts.find((f) => f.node_code === '1.1' && f.year === 2024)!
    const n12 = facts.find((f) => f.node_code === '1.2' && f.year === 2024)!
    expect(n11.coccur_set).toContain('1.2')
    expect(n12.coccur_set).toContain('1.1')
  })
})
