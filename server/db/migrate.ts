/**
 * 应用迁移（bank.db + user.db 各自独立迁移序列）。
 * 用法：bun run db:migrate
 */
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { getBankDb, getUserDb } from './client'

migrate(getBankDb(), { migrationsFolder: './drizzle/bank' })
migrate(getUserDb(), { migrationsFolder: './drizzle/user' })

console.log('[db] 迁移已应用：data/bank.db + data/user.db')
