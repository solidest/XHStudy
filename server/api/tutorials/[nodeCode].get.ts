import { eq } from 'drizzle-orm'
import { getBankDb } from '../../db/client'
import { knowledgeNodes, tutorials } from '../../db/schema.bank'
import { raiseApiError } from '../../utils/api-error'

export default defineEventHandler((event) => {
  const nodeCode = getRouterParam(event, 'nodeCode')
  if (!nodeCode) raiseApiError(404, 'NOT_FOUND', '缺少节点编号')
  const db = getBankDb()

  const node = db.select().from(knowledgeNodes).where(eq(knowledgeNodes.nodeCode, nodeCode)).get()
  if (!node) raiseApiError(404, 'NOT_FOUND', `节点 ${nodeCode} 不存在`)

  const tutorial = db.select().from(tutorials).where(eq(tutorials.nodeCode, nodeCode)).get() ?? null

  return { node, tutorial }
})
