/**
 * 题目上下文解析（题组共享材料/插图）。
 * 一组题共用一段情境材料 + 配图：图挂在组内某成员（通常首个成员）上，
 * 其余成员查看/导出时需继承组内共享插图与材料。
 */
import { inArray, sql } from 'drizzle-orm'
import type { BankDb } from '../db/client'
import { figures, questionGroups } from '../db/schema.bank'

export function findQuestionGroup(db: BankDb, questionId: string): { groupId: string; year: number | null; material: string | null; memberIds: string | null } | undefined {
  const escaped = questionId.replace(/[\\_%]/g, (c) => `\\${c}`)
  return db
    .select()
    .from(questionGroups)
    .where(sql`${questionGroups.memberIds} LIKE ${`%"${escaped}"%`} ESCAPE '\\'`)
    .get()
}

export function groupMemberIds(group: { memberIds: string | null }): string[] {
  try {
    return JSON.parse(group.memberIds ?? '[]') as string[]
  } catch {
    return []
  }
}

/** 题目有效插图：自身 + 所属题组共享插图（按 figure_id 去重） */
export function effectiveFigures(db: BankDb, questionId: string): { figureId: string; questionId: string; path: string; width: number | null; height: number | null; caption: string | null }[] {
  const group = findQuestionGroup(db, questionId)
  const ids = group ? groupMemberIds(group) : [questionId]
  const rows = db.select().from(figures).where(inArray(figures.questionId, ids)).all()
  const seen = new Set<string>()
  return rows.filter((r) => {
    if (seen.has(r.figureId)) return false
    seen.add(r.figureId)
    return true
  })
}
