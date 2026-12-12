/**
 * 领域类型与枚举常量（共享层）
 * 依据《软件详细设计说明书》V1.0 §1 / §2 与《需求规格说明书》V1.7
 * 术语红线：用「知识体系」；「考点」≠「体系节点」；卷型必须显式区分。
 */

// ---- 角色 ----
export const ROLES = ['guest', 'student', 'teacher', 'researcher', 'content_admin', 'sys_admin'] as const
export type Role = (typeof ROLES)[number]

export const ROLE_LABELS: Record<Role, string> = {
  guest: '游客',
  student: '学生',
  teacher: '教师',
  researcher: '教研员',
  content_admin: '内容管理员',
  sys_admin: '系统管理员',
}

// ---- 卷型（文综 ≤2019 / 等级考 ≥2020，不可只靠年份推断）----
export const PAPER_TYPES = ['文综', '等级考'] as const
export type PaperType = (typeof PAPER_TYPES)[number]

// ---- 题型 ----
export const QUESTION_TYPES = ['单选', '填空', '简答', '论述', '作图'] as const
export type QuestionType = (typeof QUESTION_TYPES)[number]

// ---- 能力层级 ----
export const ABILITY_LEVELS = ['识记', '理解', '应用', '评价'] as const
export type AbilityLevel = (typeof ABILITY_LEVELS)[number]

// ---- 区域范围 ----
export const REGION_SCOPES = ['中国', '世界', '北京本地'] as const
export type RegionScope = (typeof REGION_SCOPES)[number]

// ---- 图像类型 ----
export const FIGURE_TYPES = ['区域图', '等值线', '剖面', '统计图', '框图', '景观照片'] as const
export type FigureType = (typeof FIGURE_TYPES)[number]

// ---- 难度 ----
export const DIFFICULTY_LEVELS = ['易', '中', '难'] as const
export type DifficultyLevel = (typeof DIFFICULTY_LEVELS)[number]

// ---- 标注 ----
export const TAG_ROLES = ['primary', 'secondary'] as const
export type TagRole = (typeof TAG_ROLES)[number]

export const TAG_SCOPES = ['point', 'theme'] as const
export type TagScope = (typeof TAG_SCOPES)[number]

// ---- 体系层级 ----
/** 一级模块 1—5（与 node_code 首段数字一致） */
export const MODULE_CODES = ['1', '2', '3', '4', '5'] as const
export type ModuleCode = (typeof MODULE_CODES)[number]

/** 知识体系层级：1 模块 / 2 二级主题 / 3 三级专题 / 4 四级知识点 */
export const NODE_LEVELS = [1, 2, 3, 4] as const
export type NodeLevel = (typeof NODE_LEVELS)[number]

// ---- 会话用户（密封会话中存储的公开信息）----
export interface SessionUser {
  id: string
  username: string
  nickname?: string
  roles: Role[]
}

// ---- 审计动作 ----
export const AUDIT_ACTIONS = ['增', '改', '删', '整版替换', '回滚', '越权拒绝'] as const
export type AuditAction = (typeof AUDIT_ACTIONS)[number]

// ---- 统计事实表（stats.ts 唯一产出）----
/**
 * 节点—题—年事实：一份数据供热力图/矩阵/覆盖度/趋势共用（技术栈 §2）
 * - primary_score / primary_count：只归属 primary 主节点，一题一计
 * - coccur_set：该节点参与的共现节点集合（主+次，按题组计）
 */
export interface NodeQuestionYearFact {
  node_code: string
  year: number
  primary_score: number
  primary_count: number
  coccur_set: string[]
}

// ---- 推荐 ----
/** 推荐理由（规则型，禁止黑箱输出，理由必填） */
export interface RecommendationReason {
  /** 主标签命中描述 */
  primary: string
  /** 次标签命中描述（可空） */
  secondary?: string
  /** 加分因素（如稀缺度、新鲜度） */
  bonus?: string
}

export interface RecommendedQuestion {
  question_id: string
  reason: RecommendationReason
  /** 命中方式：主标签 / 次标签 / 相邻知识点（降级） */
  match: 'primary' | 'secondary' | 'adjacent'
  /** 降级链显式标注：已跨至相邻知识点 */
  degraded?: boolean
}

/** 降级链（需求 5.7）：可选不足 → 放宽年份/卷型 → 相邻节点 → 空 */
export const RECOMMEND_DEGRADE_STEPS = [
  'relax_year_paper',
  'expand_adjacent',
  'empty',
] as const
export type RecommendDegradeStep = (typeof RECOMMEND_DEGRADE_STEPS)[number]
