/**
 * 双库连接（bank.db 只读为主 / user.db 读写），物理隔离、不共享连接。
 * 依据《软件详细设计说明书》V1.0 §1.1 / 《技术栈说明书》V2.2。
 *
 * - WAL + busy_timeout（浏览器读、管理端少量写，WAL 足够）
 * - 连接惰性初始化，避免构建期/非服务上下文产生副作用
 * - 测试通过环境变量 BANK_DB_PATH / USER_DB_PATH 指向演练库，禁止触碰生产库
 */
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import Database from 'better-sqlite3'
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import * as bankSchema from './schema.bank'
import * as userSchema from './schema.user'

export type BankDb = BetterSQLite3Database<typeof bankSchema>
export type UserDb = BetterSQLite3Database<typeof userSchema>

function resolveDbPath(envKey: string, fallback: string): string {
  const p = process.env[envKey] || resolve(process.cwd(), fallback)
  mkdirSync(dirname(p), { recursive: true })
  return p
}

function openSqlite(path: string, _name: string): Database.Database {
  const db = new Database(path)
  db.pragma('journal_mode = WAL')
  db.pragma('busy_timeout = 5000')
  db.pragma('foreign_keys = ON')
  return db
}

let bankDbInstance: BankDb | undefined
let bankRawInstance: Database.Database | undefined
let userDbInstance: UserDb | undefined

/** bank.db 原始 better-sqlite3 连接（供 FTS5 等原生 SQL 使用） */
export function getBankRaw(): Database.Database {
  if (!bankRawInstance) {
    bankRawInstance = openSqlite(resolveDbPath('BANK_DB_PATH', 'data/bank.db'), 'bank')
  }
  return bankRawInstance
}

export function getBankDb(): BankDb {
  if (!bankDbInstance) {
    bankDbInstance = drizzle(getBankRaw(), { schema: bankSchema })
  }
  return bankDbInstance
}

export function getUserDb(): UserDb {
  if (!userDbInstance) {
    const raw = openSqlite(resolveDbPath('USER_DB_PATH', 'data/user.db'), 'user')
    userDbInstance = drizzle(raw, { schema: userSchema })
  }
  return userDbInstance
}
