import { buildNetwork } from '../../services/graph'

export default defineEventHandler((event) => {
  const q = getQuery(event)
  const level = Number(q.level ?? 2)
  const threshold = Number(q.threshold ?? 2)
  const module = q.module as string | undefined
  const years = q.yearFrom || q.yearTo
    ? Array.from({ length: 12 }, (_, i) => 2014 + i).filter((y) =>
        (q.yearFrom ? y >= Number(q.yearFrom) : true) && (q.yearTo ? y <= Number(q.yearTo) : true),
      )
    : undefined
  const paperTypes = q.paperType ? [q.paperType] : undefined
  return buildNetwork(level, threshold, module, years, paperTypes as ('文综' | '等级考')[] | undefined)
})
