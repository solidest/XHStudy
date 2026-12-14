/**
 * 知识关联网络（需求 5.6 / 详细设计 §2.2）。
 * 数据链路：coccur_set → 共现矩阵 → 边列表（阈值过滤）→ 节点（大小=频次，颜色=模块）。
 * 默认视图：21 个二级主题为节点；可下钻到三级/四级。
 */
import { getBankDb } from '../db/client'
import { knowledgeNodes } from '../db/schema.bank'
import { cooccurrenceMatrix, computeCoverage } from './stats'
import type { PaperType } from '#shared/types'

export interface NetworkNode {
  id: string
  name: string
  module: string
  /** 节点大小：命中频次（覆盖度） */
  size: number
  /** 社区簇（Louvain/标签传播），跨模块强关联自动成簇 */
  cluster: number
}

export interface NetworkEdge {
  source: string
  target: string
  count: number
}

export function buildNetwork(
  level = 2,
  threshold = 2,
  moduleCode?: string,
  years?: number[],
  paperTypes?: PaperType[],
): { nodes: NetworkNode[]; edges: NetworkEdge[] } {
  const db = getBankDb()
  const allNodes = db.select().from(knowledgeNodes).all()
  const byCode = new Map(allNodes.map((n) => [n.nodeCode, n]))

  const ancestor = (code: string, lvl: number): string | null => {
    let c: string | null = code
    while (c) {
      const n = byCode.get(c)
      if (!n) return null
      if (n.level === lvl) return c
      c = n.parentCode
    }
    return null
  }

  // 共现边（四级 → 聚合到目标层级；支持年份/卷型过滤）
  const edges4 = cooccurrenceMatrix({ years, paperTypes }, threshold)
  const edgeAgg = new Map<string, { source: string; target: string; count: number }>()
  for (const e of edges4) {
    const s = ancestor(e.source, level)
    const t = ancestor(e.target, level)
    if (!s || !t || s === t) continue
    const a = s < t ? s : t
    const b = s < t ? t : s
    const k = `${a}|${b}`
    const cur = edgeAgg.get(k) ?? { source: a, target: b, count: 0 }
    cur.count += e.count
    edgeAgg.set(k, cur)
  }

  const coverage = computeCoverage()
  // 节点集合：出现在边中的节点 + 覆盖度命中节点（可打标层级）
  const nodeSet = new Set<string>()
  for (const e of edgeAgg.values()) {
    nodeSet.add(e.source)
    nodeSet.add(e.target)
  }
  const nodes: NetworkNode[] = []
  const filteredNodeSet = new Set<string>()
  for (const code of nodeSet) {
    const n = byCode.get(code)
    if (!n) continue
    if (moduleCode && n.moduleCode !== moduleCode) continue
    filteredNodeSet.add(code)
    nodes.push({
      id: code,
      name: n.name,
      module: n.moduleCode,
      size: coverage.get(code) ?? 0,
      cluster: 0,
    })
  }

  // 边只保留两端都在过滤后节点集内的（避免模块过滤产生悬空边）
  const edges = [...edgeAgg.values()].filter((e) => filteredNodeSet.has(e.source) && filteredNodeSet.has(e.target))

  // 社区发现：加权标签传播（共现强弱自动分簇，可产生跨模块强关联簇）
  const clusters = detectCommunities(nodes.map((n) => n.id), edges)
  for (const n of nodes) {
    n.cluster = clusters.get(n.id) ?? 0
  }

  return { nodes, edges }
}

/**
 * 加权标签传播社区发现（自研，替代 louvain 包；网络规模小，精度足够）。
 * 每轮每个节点取邻居（按共现权重）的多数标签，收敛后重映射为 0..k-1。
 */
export function detectCommunities(
  nodeIds: string[],
  edges: { source: string; target: string; count: number }[],
): Map<string, number> {
  const labels = new Map(nodeIds.map((n, i) => [n, i]))
  for (let iter = 0; iter < 30; iter++) {
    let changed = false
    for (const node of nodeIds) {
      const weightByLabel = new Map<number, number>()
      for (const e of edges) {
        if (e.source === node) weightByLabel.set(labels.get(e.target)!, (weightByLabel.get(labels.get(e.target)!) ?? 0) + e.count)
        else if (e.target === node) weightByLabel.set(labels.get(e.source)!, (weightByLabel.get(labels.get(e.source)!) ?? 0) + e.count)
      }
      let best = labels.get(node)!
      let bestWeight = -1
      for (const [label, w] of weightByLabel) {
        if (w > bestWeight || (w === bestWeight && label < best)) {
          best = label
          bestWeight = w
        }
      }
      if (best !== labels.get(node)) {
        labels.set(node, best)
        changed = true
      }
    }
    if (!changed) break
  }
  // 重映射为连续 id
  const remap = new Map<number, number>()
  let next = 0
  const result = new Map<string, number>()
  for (const node of nodeIds) {
    const raw = labels.get(node)!
    if (!remap.has(raw)) remap.set(raw, next++)
    result.set(node, remap.get(raw)!)
  }
  return result
}
