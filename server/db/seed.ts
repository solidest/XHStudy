/**
 * 演练账号 seed（开发/E2E 共用，非生产）。
 * 用法：bun run db:seed
 * 密码散列用 @adonisjs/hash（与 nuxt-auth-utils 的 verifyPassword 同源，PHC scrypt 格式）。
 */
import { Hash } from '@adonisjs/hash'
import { Scrypt } from '@adonisjs/hash/drivers/scrypt'
import { eq } from 'drizzle-orm'
import { getUserDb } from './client'
import { users, userRoles } from './schema.user'
// 注：本脚本可独立经 bun 运行，不依赖 Nuxt 的 #shared 别名，故用相对导入
import type { Role } from '../../shared/types'

export interface SeedUser {
  id: string
  username: string
  password: string
  nickname: string
  roles: Role[]
}

export const SEED_USERS: SeedUser[] = [
  { id: 'u_student', username: 'student', password: 'student123', nickname: '学生甲', roles: ['student'] },
  { id: 'u_student2', username: 'student2', password: 'student123', nickname: '学生乙', roles: ['student'] },
  { id: 'u_student3', username: 'student3', password: 'student123', nickname: '学生丙', roles: ['student'] },
  { id: 'u_student4', username: 'student4', password: 'student123', nickname: '学生丁', roles: ['student'] },
  { id: 'u_student5', username: 'student5', password: 'student123', nickname: '学生戊', roles: ['student'] },
  { id: 'u_student6', username: 'student6', password: 'student123', nickname: '学生己', roles: ['student'] },
  { id: 'u_student7', username: 'student7', password: 'student123', nickname: '学生庚', roles: ['student'] },
  { id: 'u_student8', username: 'student8', password: 'student123', nickname: '学生辛', roles: ['student'] },
  { id: 'u_student9', username: 'student9', password: 'student123', nickname: '学生壬', roles: ['student'] },
  { id: 'u_student10', username: 'student10', password: 'student123', nickname: '学生癸', roles: ['student'] },
  { id: 'u_teacher', username: 'teacher', password: 'teacher123', nickname: '王老师', roles: ['teacher'] },
  { id: 'u_researcher', username: 'researcher', password: 'researcher123', nickname: '李教研员', roles: ['researcher'] },
  { id: 'u_content_admin', username: 'content_admin', password: 'admin123', nickname: '内容管理员', roles: ['content_admin'] },
  { id: 'u_sys_admin', username: 'sys_admin', password: 'admin123', nickname: '系统管理员', roles: ['sys_admin'] },
]

export async function seedUsers(db = getUserDb()) {
  // 演练库用低 cost（2048）加速登录校验，缓解 E2E 并行负载下 scrypt 超时；非生产凭据
  const hash = new Hash(new Scrypt({ cost: 2048, blockSize: 8, parallelization: 1, maxMemory: 32 * 1024 * 1024 }))
  for (const su of SEED_USERS) {
    const passwordHash = await hash.make(su.password)
    const existing = db.select().from(users).where(eq(users.username, su.username)).get()
    if (existing) {
      db.update(users).set({ passwordHash }).where(eq(users.id, existing.id)).run()
    } else {
      db.insert(users).values({
        id: su.id,
        username: su.username,
        passwordHash,
        nickname: su.nickname,
      }).run()
    }
    db.delete(userRoles).where(eq(userRoles.userId, su.id)).run()
    for (const role of su.roles) {
      db.insert(userRoles).values({ userId: su.id, role }).run()
    }
  }
}

if (import.meta.main) {
  await seedUsers()
  console.log(`[seed] 完成：${SEED_USERS.length} 个账号`)
}
