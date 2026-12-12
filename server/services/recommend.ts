/**
 * 规则型推荐引擎（禁止深度学习/向量训练）。
 * 任何推荐结果必带可读理由（主标签命中 → 次标签命中 → 加分因素）。
 * M0：接口与理由模板落地；规则在 M4 基于 M1 标注数据实现。
 */
import type { RecommendedQuestion, RecommendationReason } from '#shared/types'

export interface RecommendPaperInput {
  nodeCodes: string[]
  count: number
  maxScore?: number
  difficultyMix?: Record<'易' | '中' | '难', number>
  crossYear?: boolean
}

/** 组装推荐理由（固定模板：主标签 → 次标签 → 加分因素） */
export function buildReason(primary: string, secondary?: string, bonus?: string): RecommendationReason {
  return { primary, ...(secondary ? { secondary } : {}), ...(bonus ? { bonus } : {}) }
}

/** 智能组卷（教师侧）— M4 实现 */
export function recommendPaper(_input: RecommendPaperInput): RecommendedQuestion[] {
  return []
}

/** 同类题（学生侧，主节点 + 图像类型 + 区域范围）— M4 实现 */
export function recommendSimilar(_questionId: string): RecommendedQuestion[] {
  return []
}

/** 前置/进阶（基于体系树结构）— M4 实现 */
export function recommendPrePost(_questionId: string): RecommendedQuestion[] {
  return []
}

/** 薄弱点补强（≤10 题）— M4 实现 */
export function recommendWeak(_userId: string): RecommendedQuestion[] {
  return []
}
