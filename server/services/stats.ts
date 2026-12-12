/**
 * 统计口径唯一实现（CLAUDE.md 最高优先级红线）。
 * 所有「分值/题数/占比」聚合只经本文件，产出 NodeQuestionYearFact[]；
 * 六类热力图、矩阵、覆盖度、趋势全部从它派生，禁止在别处另写聚合。
 *
 * M1：computeFacts 读真实 bank.db 产出事实表；validateYearScoreTotals 校验红线。
 */
import { eq } from 'drizzle-orm'
import { getBankDb } from '../db/client'
import { questions, questionTags, questionGroups } from '../db/schema.bank'
import type { NodeQuestionYearFact, PaperType, ModuleCode, FigureType } from '#shared/types'

export interface StatsFilters {
  /** 年份区间（含边界） */
  years?: number[]
  paperTypes?: PaperType[]
  moduleCodes?: ModuleCode[]
  figureTypes?: FigureType[]
}

/** 六类热力图（详细设计 §2.1） */
export type HeatmapType =
  | 'node-year' // 体系节点 × 年份
  | 'theme-year' // 二级主题 × 年份
  | 'point-year' // 考点 × 年份
  | 'point-type' // 考点 × 题型
  | 'figure-year' // 图像类型 × 年份
  | 'module-weight' // 模块 × 分值权重（年份区间，占比口径）

export const HEATMAP_TYPES: HeatmapType[] = [
  'node-year',
  'theme-year',
  'point-year',
  'point-type',
  'figure-year',
  'module-weight',
]

/**
 * 产出节点—题—年事实表（读真实 bank.db）。
 * 规则（CLAUDE.md 统计口径）：
 * - 分值/题数只归属 primary 主节点，一题一计；secondary 不进分值。
 * - 共现按题组：主+次节点都参与，同一 group_id 内两节点同现计 1 次。
 */
export function computeFacts(filters: StatsFilters = {}): NodeQuestionYearFact[] {
  const db = getBankDb()

  const primaryRows = db
    .select({
      questionId: questions.questionId,
      year: questions.year,
      paperType: questions.paperType,
      score: questions.score,
      nodeCode: questionTags.nodeCode,
    })
    .from(questions)
    .innerJoin(questionTags, eq(questionTags.questionId, questions.questionId))
    .where(eq(questionTags.role, 'primary'))
    .all()

  const allTags = db.select().from(questionTags).all()
  const groups = db.select().from(questionGroups).all()

  const { years, paperTypes, moduleCodes } = filters
  const filtered = primaryRows.filter((r) => {
    if (years && years.length && !years.includes(r.year)) return false
    if (paperTypes && paperTypes.length && !paperTypes.includes(r.paperType as PaperType)) return false
    if (moduleCodes && moduleCodes.length && !moduleCodes.includes(r.nodeCode.split('.')[0] as ModuleCode)) return false
    return true
  })

  // 一题一计：分值只归 primary
  const factMap = new Map<string, NodeQuestionYearFact>()
  for (const r of filtered) {
    const key = `${r.nodeCode}|${r.year}`
    const f = factMap.get(key) ?? {
      node_code: r.nodeCode,
      year: r.year,
      primary_score: 0,
      primary_count: 0,
      coccur_set: [],
    }
    f.primary_score += r.score
    f.primary_count += 1
    factMap.set(key, f)
  }

  // 共现按题组（主+次都参与；同组内两节点同现计 1 次）
  const tagByQuestion = new Map<string, string[]>()
  for (const t of allTags) {
    const arr = tagByQuestion.get(t.questionId) ?? []
    arr.push(t.nodeCode)
    tagByQuestion.set(t.questionId, arr)
  }
  for (const g of groups) {
    let memberIds: string[] = []
    try {
      memberIds = JSON.parse(g.memberIds ?? '[]') as string[]
    } catch {
      continue
    }
    const nodeSet = new Set<string>()
    for (const qid of memberIds) {
      for (const nc of tagByQuestion.get(qid) ?? []) nodeSet.add(nc)
    }
    const nodes = [...nodeSet]
    for (const nc of nodes) {
      const fact = factMap.get(`${nc}|${g.year}`)
      if (!fact) continue
      for (const other of nodes) {
        if (other !== nc && !fact.coccur_set.includes(other)) {
          fact.coccur_set.push(other)
        }
      }
    }
  }

  return [...factMap.values()]
}

export interface YearScoreCheck {
  year: number
  /** 期望卷面总分；null 表示该年不在期望范围内（如误解析出的未知年份） */
  expectedTotal: number | null
  actualTotal: number
  diff: number
  ok: boolean
}

/**
 * 校验红线（需求 4.6）：任一年「主节点分值合计 == 卷面总分」。
 * 不符则返回差额（diff），阻断式，禁止静默修正。
 * 遍历「事实年份 ∪ 期望年份」的并集：事实中出现未知年份时同样报错（不静默通过）。
 */
export function validateYearScoreTotals(
  facts: NodeQuestionYearFact[],
  expectedByYear: Record<number, number>,
): YearScoreCheck[] {
  const byYear = new Map<number, number>()
  for (const fact of facts) {
    byYear.set(fact.year, (byYear.get(fact.year) ?? 0) + fact.primary_score)
  }
  const years = new Set<number>([
    ...Object.keys(expectedByYear).map(Number),
    ...byYear.keys(),
  ])
  return [...years].sort((a, b) => a - b).map((year) => {
    const expectedTotal = expectedByYear[year] ?? null
    const actualTotal = byYear.get(year) ?? 0
    if (expectedTotal === null) {
      // 未知年份：不在期望范围，红线不得静默通过
      return { year, expectedTotal: null, actualTotal, diff: actualTotal, ok: false }
    }
    const diff = actualTotal - expectedTotal
    return { year, expectedTotal, actualTotal, diff, ok: Math.abs(diff) < 1e-9 }
  })
}

/** 六类热力图派生（M3 实现，从 computeFacts 的事实表 pivot 得到） */
export function heatmap(_type: HeatmapType, _filters: StatsFilters) {
  return { type: _type, cells: [] }
}
