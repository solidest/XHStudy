/**
 * 应用迁移（bank.db + user.db 各自独立迁移序列）。
 * 用法：bun run db:migrate
 */
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { getBankDb, getBankRaw, getUserDb } from './client'

migrate(getBankDb(), { migrationsFolder: './drizzle/bank' })
migrate(getUserDb(), { migrationsFolder: './drizzle/user' })

// FTS5 虚拟表（drizzle 不直接支持，用原生 SQL；与 import 脚本共用同一建表语句）
getBankRaw().exec('CREATE VIRTUAL TABLE IF NOT EXISTS questions_fts USING fts5(question_id UNINDEXED, content)')

console.log('[db] 迁移已应用：data/bank.db + data/user.db（含 questions_fts）')
