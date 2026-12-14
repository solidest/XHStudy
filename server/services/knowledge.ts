/**
 * 知识体系整版替换与回滚（需求 5.4 / 验收 14）。
 * 差异确认：新旧树按 node_code 集合 diff → 新增/改名/删除/移动四类。
 * 回滚：替换前将全量节点 + 打标 JSON 存入 knowledge_snapshots，回滚恢复最近一份快照。
 *
 * 整树重建涉及自引用外键（parent_code→node_code）与 question_tags 外键，
 * 采用「重建期间临时关闭 foreign_keys」的 SQLite 常规做法（管理端低频操作）。
 */
import { sql, eq } from 'drizzle-orm'
import { getBankDb, getBankRaw } from '../db/client'
import { knowledgeNodes, knowledgeSnapshots, questionTags, nodeAliases, tutorials } from '../db/schema.bank'

export interface KnowledgeNodeRow {
  nodeCode: string
  name: string
  level: number
  parentCode: string | null
  moduleCode: string
  description: string | null
  sort: number | null
  isTaggable: number
}

export interface KnowledgeNodeInput {
  nodeCode: string
  name: string
  level: number
  parentCode: string | null
  moduleCode: string
  description?: string | null
  sort?: number | null
  isTaggable?: number
}

export interface KnowledgeDiff {
  added: string[]
  renamed: { code: string; from: string; to: string }[]
  deleted: string[]
  moved: { code: string; from: string; to: string }[]
}

interface TagRow {
  questionId: string
  nodeCode: string
  role: 'primary' | 'secondary'
  scope: 'point' | 'theme' | null
  kbVersion: string
  taggedBy: string | null
  taggedAt: string | null
}

/** 校验：moduleCode 必须与 node_code 首段一致；level 与段数一致（root=0）；父节点存在（根 null） */
export function validateKnowledgeTree(nodes: KnowledgeNodeInput[]): string[] {
  const errors: string[] = []
  const codes = new Set(nodes.map((n) => n.nodeCode))
  for (const n of nodes) {
    const firstSeg = n.nodeCode.split('.')[0]
    if (n.moduleCode !== firstSeg) errors.push(`${n.nodeCode} 的 moduleCode ${n.moduleCode} 与首段 ${firstSeg} 不一致`)
    const expectLevel = n.nodeCode === 'root' ? 0 : n.nodeCode.split('.').length
    if (n.level !== expectLevel) errors.push(`${n.nodeCode} 的 level ${n.level} 应为 ${expectLevel}`)
    if (n.parentCode != null && !codes.has(n.parentCode)) errors.push(`${n.nodeCode} 的父节点 ${n.parentCode} 不存在`)
  }
  return errors
}

/** 新旧树 diff → 四类变更（纯函数） */
export function diffKnowledgeTree(oldNodes: KnowledgeNodeRow[], newNodes: KnowledgeNodeInput[]): KnowledgeDiff {
  const oldMap = new Map(oldNodes.map((n) => [n.nodeCode, n]))
  const newMap = new Map(newNodes.map((n) => [n.nodeCode, n]))
  const diff: KnowledgeDiff = { added: [], renamed: [], deleted: [], moved: [] }

  for (const code of newMap.keys()) {
    const old = oldMap.get(code)
    if (!old) {
      diff.added.push(code)
      continue
    }
    const nu = newMap.get(code)!
    if (old.name !== nu.name) diff.renamed.push({ code, from: old.name, to: nu.name })
    if (old.parentCode !== nu.parentCode) diff.moved.push({ code, from: old.parentCode ?? '(根)', to: nu.parentCode ?? '(根)' })
  }
  for (const code of oldMap.keys()) {
    if (!newMap.has(code)) diff.deleted.push(code)
  }
  return diff
}

function loadAllNodes(): KnowledgeNodeRow[] {
  return getBankDb().select().from(knowledgeNodes).all() as KnowledgeNodeRow[]
}

function loadAllTags(): TagRow[] {
  return getBankDb().select().from(questionTags).all() as unknown as TagRow[]
}

/** 清理被删节点的别名/教程（孤儿外键） */
function cleanOrphans(deletedCodes: Set<string>): void {
  const db = getBankDb()
  for (const code of deletedCodes) {
    db.delete(nodeAliases).where(eq(nodeAliases.nodeCode, code)).run()
    db.delete(tutorials).where(eq(tutorials.nodeCode, code)).run()
  }
}

/** 整树重建（临时关外键 + 事务保证原子性） */
function rebuild(nodes: KnowledgeNodeInput[], tags: TagRow[]): void {
  const db = getBankDb()
  const raw = getBankRaw()
  raw.pragma('foreign_keys = OFF')
  try {
    db.transaction((tx) => {
      tx.delete(questionTags).run()
      tx.delete(knowledgeNodes).run()
      for (const n of nodes) {
        tx.insert(knowledgeNodes).values({
          nodeCode: n.nodeCode,
          name: n.name,
          level: n.level,
          parentCode: n.parentCode,
          moduleCode: n.moduleCode,
          description: n.description ?? null,
          sort: n.sort ?? null,
          isTaggable: n.isTaggable ?? 1,
        }).run()
      }
      for (const t of tags) {
        tx.insert(questionTags).values({
          questionId: t.questionId,
          nodeCode: t.nodeCode,
          role: t.role,
          scope: t.scope,
          kbVersion: t.kbVersion,
          taggedBy: t.taggedBy,
          taggedAt: t.taggedAt,
        }).run()
      }
    })
  } finally {
    raw.pragma('foreign_keys = ON')
  }
}

export interface ReplaceResult {
  diff: KnowledgeDiff
  applied: boolean
  errors?: string[]
}

/**
 * 整版替换：apply=false 仅返回差异预览；apply=true 备份快照 + 整树重建（保留未删节点的打标）。
 */
export function replaceKnowledgeTree(newNodes: KnowledgeNodeInput[], apply: boolean, kbVersion: string): ReplaceResult {
  const oldNodes = loadAllNodes()
  const diff = diffKnowledgeTree(oldNodes, newNodes)
  if (!apply) return { diff, applied: false }

  const errors = validateKnowledgeTree(newNodes)
  if (errors.length) return { diff, applied: false, errors }

  const db = getBankDb()
  // 备份快照（回滚依据，含节点 + 打标）
  db.insert(knowledgeSnapshots).values({
    kbVersion,
    snapshot: JSON.stringify({ nodes: oldNodes, tags: loadAllTags() }),
    createdAt: new Date().toISOString(),
  }).run()

  // 保留未删节点的打标，删节点的打标清除；清理被删节点的别名/教程（孤儿外键）
  const deletedSet = new Set(diff.deleted)
  cleanOrphans(deletedSet)
  // 存活标签随新树版本更新 kb_version（版本一致性）
  const remainingTags = loadAllTags()
    .filter((t) => !deletedSet.has(t.nodeCode))
    .map((t) => ({ ...t, kbVersion }))
  rebuild(newNodes, remainingTags)
  return { diff, applied: true }
}

/** 回滚到最近一份快照 */
export function rollbackKnowledge(): { rolledBack: boolean; kbVersion?: string } {
  const db = getBankDb()
  const snap = db.select().from(knowledgeSnapshots).orderBy(sql`${knowledgeSnapshots.id} DESC`).get()
  if (!snap) return { rolledBack: false }
  const { nodes, tags } = JSON.parse(snap.snapshot) as { nodes: KnowledgeNodeInput[]; tags: TagRow[] }
  rebuild(nodes, tags)
  return { rolledBack: true, kbVersion: snap.kbVersion }
}
