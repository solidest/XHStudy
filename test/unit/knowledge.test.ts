import { describe, it, expect } from 'vitest'
import { diffKnowledgeTree, validateKnowledgeTree } from '#server/services/knowledge'
import type { KnowledgeNodeRow, KnowledgeNodeInput } from '#server/services/knowledge'

function node(code: string, name: string, level: number, parent: string | null, module = code.split('.')[0]!): KnowledgeNodeInput {
  return { nodeCode: code, name, level, parentCode: parent, moduleCode: module }
}

function row(code: string, name: string, level: number, parent: string | null): KnowledgeNodeRow {
  return { nodeCode: code, name, level, parentCode: parent, moduleCode: code.split('.')[0]!, description: null, sort: null, isTaggable: 1 }
}

describe('知识体系整版替换 diff（验收 14）', () => {
  it('识别新增/改名/删除/移动四类', () => {
    const old = [
      row('1', '自然地理', 1, null),
      row('1.1', '大气', 2, '1'),
      row('1.1.1', '天气', 3, '1.1'),
    ]
    const nu = [
      node('1', '自然地理', 1, null), // 不变
      node('1.1', '大气圈', 2, '1'), // 改名
      node('1.1.1', '天气', 3, '1.2'), // 移动（父变更）
      node('1.2', '水文', 2, '1'), // 新增
    ]
    const diff = diffKnowledgeTree(old, nu)
    expect(diff.added).toEqual(['1.2'])
    expect(diff.renamed).toEqual([{ code: '1.1', from: '大气', to: '大气圈' }])
    expect(diff.deleted).toEqual([])
    expect(diff.moved).toEqual([{ code: '1.1.1', from: '1.1', to: '1.2' }])
  })

  it('识别删除', () => {
    const old = [row('1', '自然地理', 1, null), row('1.1', '大气', 2, '1')]
    const nu = [node('1', '自然地理', 1, null)]
    expect(diffKnowledgeTree(old, nu).deleted).toEqual(['1.1'])
  })

  it('校验：moduleCode 与首段不一致 / 父节点不存在 → 报错', () => {
    const badModule = [node('1.1', '大气', 2, '1', '2')]
    expect(validateKnowledgeTree(badModule)).toContain('1.1 的 moduleCode 2 与首段 1 不一致')

    const badParent = [node('1.1', '大气', 2, '9')]
    expect(validateKnowledgeTree(badParent)).toContain('1.1 的父节点 9 不存在')
  })
})
