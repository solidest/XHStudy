import { getBankDb } from '../../../db/client'
import { knowledgeNodes } from '../../../db/schema.bank'
import { requirePermission } from '../../../utils/auth'

/** 全量节点平铺列表（内容管理员，整版替换界面加载用） */
export default defineEventHandler((event) => {
  requirePermission(event, 'content:manage')
  const db = getBankDb()
  return { nodes: db.select().from(knowledgeNodes).all() }
})
