import { cooccurrenceMatrix } from '../../services/stats'

export default defineEventHandler((event) => {
  const threshold = Number(getQuery(event).threshold ?? 2)
  const cells = cooccurrenceMatrix({}, threshold)
  // 去重节点集合（行/列）
  const nodes = [...new Set(cells.flatMap((c) => [c.source, c.target]))].sort()
  return { nodes, cells, threshold }
})
