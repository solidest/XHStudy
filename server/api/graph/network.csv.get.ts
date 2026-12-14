import { buildNetwork } from '../../services/graph'
import { requirePermission } from '../../utils/auth'

/** 分析结果导出（边列表 CSV），需 analysis:export 权限 */
export default defineEventHandler((event) => {
  requirePermission(event, 'analysis:export')
  const q = getQuery(event)
  const qstr = (v: unknown) => (Array.isArray(v) ? v[0] : v) as string | undefined
  const level = Number(qstr(q.level) ?? 2)
  const threshold = Number(qstr(q.threshold) ?? 2)
  const moduleCode = qstr(q.module)
  const { edges } = buildNetwork(level, threshold, moduleCode)
  const header = 'source,target,count'
  const rows = edges.map((e) => `${e.source},${e.target},${e.count}`)
  const csv = [header, ...rows].join('\n')
  setResponseHeader(event, 'Content-Type', 'text/csv; charset=utf-8')
  setResponseHeader(event, 'Content-Disposition', 'attachment; filename="network.csv"')
  return csv
})
