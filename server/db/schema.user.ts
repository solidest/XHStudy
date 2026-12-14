/**
 * user.db — 个人数据库 Schema（Drizzle）
 * 依据《软件详细设计说明书》V1.0 §1.3 逐表定义。
 * 个人数据按 user_id 强隔离；教师侧不提供任何学生作答入口。
 */
import {
  sqliteTable,
  text,
  integer,
  real,
  index,
  primaryKey,
  foreignKey,
} from 'drizzle-orm/sqlite-core'

// ---- 账号 ----
export const users = sqliteTable(
  'users',
  {
    id: text('id').primaryKey(),
    username: text('username').notNull(),
    passwordHash: text('password_hash').notNull(), // scrypt
    nickname: text('nickname'),
  },
  (t) => [index('idx_users_username').on(t.username)],
)

// ---- 用户角色（六角色，可多角色）----
export const userRoles = sqliteTable(
  'user_roles',
  {
    userId: text('user_id').notNull(),
    role: text('role', {
      enum: ['guest', 'student', 'teacher', 'researcher', 'content_admin', 'sys_admin'],
    }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.role], name: 'pk_user_roles' }),
    foreignKey({ columns: [t.userId], foreignColumns: [users.id], name: 'fk_roles_user' }),
  ],
)

// ---- 收藏 ----
export const favorites = sqliteTable(
  'favorites',
  {
    userId: text('user_id').notNull(),
    questionId: text('question_id').notNull(), // 跨库引用 bank.questions，不做外键
    createdAt: text('created_at'),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.questionId], name: 'pk_favorites' }),
    foreignKey({ columns: [t.userId], foreignColumns: [users.id], name: 'fk_favorites_user' }),
  ],
)

// ---- 错题本 ----
export const mistakes = sqliteTable(
  'mistakes',
  {
    userId: text('user_id').notNull(),
    questionId: text('question_id').notNull(),
    wrongCount: integer('wrong_count').default(0),
    lastWrongAt: text('last_wrong_at'),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.questionId], name: 'pk_mistakes' }),
    foreignKey({ columns: [t.userId], foreignColumns: [users.id], name: 'fk_mistakes_user' }),
  ],
)

// ---- 作答记录（难度回填数据源，不进入他人推荐画像；多次作答累计为多次记录）----
export const answers = sqliteTable(
  'answers',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: text('user_id').notNull(),
    questionId: text('question_id').notNull(),
    respondedAnswer: text('responded_answer'),
    scoreRate: real('score_rate'),
    answeredAt: text('answered_at'),
  },
  (t) => [
    foreignKey({ columns: [t.userId], foreignColumns: [users.id], name: 'fk_answers_user' }),
    index('idx_answers_question').on(t.questionId),
    index('idx_answers_user_question').on(t.userId, t.questionId),
  ],
)

// ---- 复习提醒 ----
export const reviewReminders = sqliteTable(
  'review_reminders',
  {
    userId: text('user_id').notNull(),
    questionId: text('question_id').notNull(),
    nextReviewAt: text('next_review_at'),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.questionId], name: 'pk_review_reminders' }),
    foreignKey({ columns: [t.userId], foreignColumns: [users.id], name: 'fk_reminders_user' }),
  ],
)

// ---- 审计日志（越权拒绝留痕，验收 8）----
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

// ---- 后台设置（键值，游客解析可见开关等，验收 16）----
export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value'),
})

