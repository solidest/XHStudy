import { z } from 'zod'
import { replaceKnowledgeTree } from '../../../services/knowledge'
import { requireUser, requirePermission } from '../../../utils/auth'
import { writeAudit } from '../../../utils/audit'

const nodeSchema = z.object({
  nodeCode: z.string().min(1),
  name: z.string().min(1),
  level: z.number().int().min(0).max(4),
  parentCode: z.string().nullable(),
  moduleCode: z.string().min(1),
  description: z.string().nullable().optional(),
  sort: z.number().nullable().optional(),
  isTaggable: z.number().int().min(0).max(1).optional(),
})

const schema = z.object({
  nodes: z.array(nodeSchema).min(1),
  kbVersion: z.string().min(1),
  apply: z.boolean().default(false),
})

/** 知识体系整版替换：apply=false 返回四类差异预览；apply=true 备份快照 + 事务替换 + 留痕 */
export default defineEventHandler(async (event) => {
  requirePermission(event, 'content:manage')
  const user = requireUser(event)
  const parsed = schema.safeParse(await readBody(event))
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: parsed.error.issues.map((i) => i.message).join('；') })
  }
  const { nodes, kbVersion, apply } = parsed.data
  const result = replaceKnowledgeTree(nodes, apply, kbVersion)

  if (apply && result.applied) {
    writeAudit({
      actorId: user.id,
      action: '整版替换',
      target: `knowledge:${kbVersion}`,
      detail: `整版替换：新增 ${result.diff.added.length} / 改名 ${result.diff.renamed.length} / 删除 ${result.diff.deleted.length} / 移动 ${result.diff.moved.length}`,
    })
  }
  return result
})
