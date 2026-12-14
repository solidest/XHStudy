/**
 * bank.db — 题库库 Schema（Drizzle）
 * 依据《软件详细设计说明书》V1.0 §1.2 逐表定义。
 * 题库为公共只读数据集，写权限归内容管理员（RBAC 服务端判定）。
 */
import { sql } from 'drizzle-orm'
import {
  sqliteTable,
  text,
  integer,
  real,
  index,
  uniqueIndex,
  primaryKey,
  foreignKey,
} from 'drizzle-orm/sqlite-core'

// ---- 知识体系树（224 节点）----
export const knowledgeNodes = sqliteTable(
  'knowledge_nodes',
  {
    nodeCode: text('node_code').primaryKey(),
    name: text('name').notNull(),
    level: integer('level').notNull(), // 1—4（= node_code 的 . 数 + 1）
    parentCode: text('parent_code'), // FK→self，根为 NULL
    // 冗余字段：与 node_code 首段数字严格一致（入库校验核对）
    moduleCode: text('module_code').notNull(),
    description: text('description'),
    sort: integer('sort'),
    isTaggable: integer('is_taggable').default(1), // 四级=1，三级专题可作上限
  },
  (t) => [
    foreignKey({ columns: [t.parentCode], foreignColumns: [t.nodeCode], name: 'fk_nodes_parent' }),
    index('idx_nodes_parent').on(t.parentCode),
    index('idx_nodes_module').on(t.moduleCode),
  ],
)

// ---- 节点别名 ----
export const nodeAliases = sqliteTable(
  'node_aliases',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    nodeCode: text('node_code').notNull(),
    alias: text('alias').notNull(),
    source: text('source'),
  },
  (t) => [
    foreignKey({ columns: [t.nodeCode], foreignColumns: [knowledgeNodes.nodeCode], name: 'fk_aliases_node' }),
    uniqueIndex('idx_aliases_unique').on(t.nodeCode, t.alias),
  ],
)

// ---- 考点（教学实务维度，两级；与体系节点无外键、不做映射）----
export const examPoints = sqliteTable(
  'exam_points',
  {
    pointCode: text('point_code').primaryKey(),
    name: text('name').notNull(),
    moduleCode: text('module_code').notNull(), // 业务上归属五大模块，但不与节点映射
    parentCode: text('parent_code'), // FK→self，二级考点的上级
    description: text('description'),
  },
  (t) => [
    foreignKey({ columns: [t.parentCode], foreignColumns: [t.pointCode], name: 'fk_points_parent' }),
    index('idx_points_module').on(t.moduleCode),
  ],
)

// ---- 题目主表 ----
export const questions = sqliteTable(
  'questions',
  {
    questionId: text('question_id').primaryKey(), // 如 2024_16_3
    year: integer('year').notNull(), // 2014—2025
    paperType: text('paper_type', { enum: ['文综', '等级考'] }).notNull(),
    mainQuestionNo: integer('main_question_no'),
    subQuestionNo: text('sub_question_no'), // 3 / (3)，单选为空
    questionType: text('question_type', { enum: ['单选', '填空', '简答', '论述', '作图'] }).notNull(),
    score: real('score').notNull(), // 等级考单选 3、文综单选 4
    stem: text('stem').notNull(),
    optionsJson: text('options_json'), // JSON 数组
    answer: text('answer'),
    analysis: text('analysis'),
    pitfall: text('pitfall'),
    isOpen: integer('is_open').default(0),
    rubric: text('rubric'), // 开放题评分层次
    abilityLevel: text('ability_level', { enum: ['识记', '理解', '应用', '评价'] }),
    sceneTheme: text('scene_theme'),
    regionScope: text('region_scope', { enum: ['中国', '世界', '北京本地'] }),
    regionName: text('region_name'),
    figureType: text('figure_type', { enum: ['区域图', '等值线', '剖面', '统计图', '框图', '景观照片'] }),
    figureMissing: integer('figure_missing').default(0), // 图缺标记（如 2017 第 11 题）
    sourceRef: text('source_ref'),
    difficultyManual: text('difficulty_manual', { enum: ['易', '中', '难'] }),
    difficultySystem: real('difficulty_system'), // 0—1 = 1 − 得分率
    difficultyCalcAt: text('difficulty_calc_at'),
  },
  (t) => [
    index('idx_questions_year').on(t.year),
    index('idx_questions_paper_type').on(t.paperType),
    index('idx_questions_type').on(t.questionType),
    index('idx_questions_ability').on(t.abilityLevel),
  ],
)

// ---- 插图元数据（附件不入库，只存相对路径 + 宽高）----
export const figures = sqliteTable(
  'figures',
  {
    figureId: text('figure_id').primaryKey(), // 如 2017_11
    questionId: text('question_id').notNull(),
    path: text('path').notNull(), // storage/figures/2017/07_图14_匈牙利.jpg
    width: integer('width'),
    height: integer('height'),
    caption: text('caption'),
  },
  (t) => [
    foreignKey({ columns: [t.questionId], foreignColumns: [questions.questionId], name: 'fk_figures_question' }),
    index('idx_figures_question').on(t.questionId),
  ],
)

// ---- 标注（1 主 + ≤2 次；primary 唯一、secondary 0-2、主次互斥）----
export const questionTags = sqliteTable(
  'question_tags',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    questionId: text('question_id').notNull(),
    nodeCode: text('node_code').notNull(),
    role: text('role', { enum: ['primary', 'secondary'] }).notNull(),
    scope: text('scope', { enum: ['point', 'theme'] }), // 四级 point / 三级 theme（无单点时的上限）
    kbVersion: text('kb_version').notNull(), // 依据的知识体系版本号
    taggedBy: text('tagged_by'),
    taggedAt: text('tagged_at'),
  },
  (t) => [
    foreignKey({ columns: [t.questionId], foreignColumns: [questions.questionId], name: 'fk_tags_question' }),
    foreignKey({ columns: [t.nodeCode], foreignColumns: [knowledgeNodes.nodeCode], name: 'fk_tags_node' }),
    index('idx_tags_question').on(t.questionId),
    index('idx_tags_node').on(t.nodeCode),
    // 部分唯一索引：仅 primary 唯一（一题恰 1 主）；secondary 0—2 不受此索引约束
    uniqueIndex('idx_tags_primary_unique').on(t.questionId).where(sql`${t.role} = 'primary'`),
  ],
)

// ---- 打标建议（教师申报 → 内容管理员审核入库，验收 16）----
export const tagSuggestions = sqliteTable(
  'tag_suggestions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    questionId: text('question_id').notNull(),
    nodeCode: text('node_code').notNull(),
    role: text('role', { enum: ['primary', 'secondary'] }).notNull(),
    scope: text('scope', { enum: ['point', 'theme'] }),
    kbVersion: text('kb_version').notNull(),
    suggestedBy: text('suggested_by').notNull(),
    status: text('status', { enum: ['pending', 'approved', 'rejected'] }).notNull().default('pending'),
    reviewedBy: text('reviewed_by'),
    reviewedAt: text('reviewed_at'),
    createdAt: text('created_at'),
  },
  (t) => [
    foreignKey({ columns: [t.questionId], foreignColumns: [questions.questionId], name: 'fk_ts_question' }),
    foreignKey({ columns: [t.nodeCode], foreignColumns: [knowledgeNodes.nodeCode], name: 'fk_ts_node' }),
    index('idx_ts_status').on(t.status),
  ],
)

// ---- 题目 ↔ 考点 关联 ----
export const questionPoints = sqliteTable(
  'question_points',
  {
    questionId: text('question_id').notNull(),
    pointCode: text('point_code').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.questionId, t.pointCode], name: 'pk_question_points' }),
    foreignKey({ columns: [t.questionId], foreignColumns: [questions.questionId], name: 'fk_qp_question' }),
    foreignKey({ columns: [t.pointCode], foreignColumns: [examPoints.pointCode], name: 'fk_qp_point' }),
  ],
)

// ---- 题组（共用情境材料）----
export const questionGroups = sqliteTable('question_groups', {
  groupId: text('group_id').primaryKey(), // 如 2014_1_3
  year: integer('year'),
  material: text('material'), // 共用情境材料正文
  memberIds: text('member_ids'), // 成员题号 JSON 数组
})

// ---- 知识体系快照（整版替换前备份，回滚用）----
export const knowledgeSnapshots = sqliteTable('knowledge_snapshots', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  kbVersion: text('kb_version').notNull(),
  snapshot: text('snapshot').notNull(), // 全量节点 JSON
  createdAt: text('created_at'),
})

// ---- 教程内容 ----
export const tutorials = sqliteTable(
  'tutorials',
  {
    tutorialId: text('tutorial_id').primaryKey(),
    nodeCode: text('node_code').notNull(),
    title: text('title'),
    content: text('content'),
    source: text('source'),
    version: text('version'),
  },
  (t) => [
    foreignKey({ columns: [t.nodeCode], foreignColumns: [knowledgeNodes.nodeCode], name: 'fk_tutorials_node' }),
    index('idx_tutorials_node').on(t.nodeCode),
  ],
)

// ---- 审计日志（管理端变更留痕；越权拒绝写 user.db 侧同名表）----
export const auditLog = sqliteTable(
  'audit_log',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    actorId: text('actor_id'),
    action: text('action', { enum: ['增', '改', '删', '整版替换', '回滚', '越权拒绝'] }).notNull(),
    target: text('target'),
    detail: text('detail'),
    createdAt: text('created_at'),
  },
  (t) => [index('idx_audit_actor').on(t.actorId), index('idx_audit_created').on(t.createdAt)],
)
