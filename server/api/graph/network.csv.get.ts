import { buildNetwork } from '../../services/graph'

export default defineEventHandler((event) => {
  const level = Number(getQuery(event).level ?? 2)
  const threshold = Number(getQuery(event).threshold ?? 2)
  const moduleCode = getQuery(event).module as string | undefined
  const { edges } = buildNetwork(level, threshold, moduleCode)
  const header = 'source,target,count'
  const rows = edges.map((e) => `${e.source},${e.target},${e.count}`)
  const csv = [header, ...rows].join('\n')
  setResponseHeader(event, 'Content-Type', 'text/csv; charset=utf-8')
  setResponseHeader(event, 'Content-Disposition', 'attachment; filename="network.csv"')
  return csv
})
