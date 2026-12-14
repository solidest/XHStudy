/**
 * 后台设置（键值，存 user.db settings 表）。
 * 供运行时配置（如游客解析可见开关）使用，持久化且可后台热更新。
 */
import { eq } from 'drizzle-orm'
import { getUserDb } from '../db/client'
import { settings } from '../db/schema.user'

// 进程内缓存（设置低频变更；setSetting 时失效）
const cache = new Map<string, string>()

export function getSetting(key: string, fallback?: string): string | undefined {
  if (cache.has(key)) return cache.get(key)
  try {
    const v = getUserDb().select().from(settings).where(eq(settings.key, key)).get()?.value
    const result = v ?? fallback
    if (result != null) cache.set(key, result)
    return result
  } catch {
    return fallback
  }
}

export function setSetting(key: string, value: string): void {
  getUserDb()
    .insert(settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: settings.key, set: { value } })
    .run()
  cache.set(key, value)
}
