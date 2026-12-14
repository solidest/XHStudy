import { buildNetwork } from '../../services/graph'

/** H3 重复 query 参数返回数组，统一取首个字符串值，避免数组与字符串比较恒 false */
function qstr(v: unknown): string | undefined {
  if (Array.isArray(v)) return typeof v[0] === 'string' ? v[0] : undefined
  return typeof v === 'string' ? v : undefined
}

export default defineEventHandler((event) => {
  const q = getQuery(event)
  const level = Number(qstr(q.level) ?? 2)
  const threshold = Number(qstr(q.threshold) ?? 2)
  const module = qstr(q.module)
  const yearFrom = qstr(q.yearFrom)
  const yearTo = qstr(q.yearTo)
  const years = yearFrom || yearTo
    ? Array.from({ length: 12 }, (_, i) => 2014 + i).filter((y) =>
        (yearFrom ? y >= Number(yearFrom) : true) && (yearTo ? y <= Number(yearTo) : true),
      )
    : undefined
  const paperType = qstr(q.paperType)
  const paperTypes = paperType ? ([paperType] as ('文综' | '等级考')[]) : undefined
  return buildNetwork(level, threshold, module, years, paperTypes)
})
