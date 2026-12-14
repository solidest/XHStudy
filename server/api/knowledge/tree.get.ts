import { asc } from 'drizzle-orm'
import { getBankDb } from '../../db/client'
import { knowledgeNodes } from '../../db/schema.bank'
import { computeCoverage } from '../../services/stats'

export default defineEventHandler((event) => {
  const withCounts = getQuery(event).withCounts === '1'
  const db = getBankDb()

  const nodes = db.select().from(knowledgeNodes).orderBy(asc(knowledgeNodes.nodeCode)).all()

  // 覆盖度聚合唯一在 stats.ts，此处只做展示
  const counts = withCounts ? computeCoverage() : null

  return {
    nodes: nodes.map((n) => ({
      node_code: n.nodeCode,
      name: n.name,
      level: n.level,
      parent_code: n.parentCode,
      module_code: n.moduleCode,
      description: n.description,
      is_taggable: n.isTaggable,
      count: counts ? (counts.get(n.nodeCode) ?? 0) : undefined,
    })),
  }
})
