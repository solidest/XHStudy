import { z } from 'zod'
import { eq } from 'drizzle-orm'
import { getUserDb } from '../../db/client'
import { users, userRoles } from '../../db/schema.user'
import { raiseApiError } from '../../utils/api-error'

const loginSchema = z.object({
  username: z.string().min(1).max(64),
  password: z.string().min(1).max(256),
})

export default defineEventHandler(async (event) => {
  const parsed = loginSchema.safeParse(await readBody(event))
  if (!parsed.success) {
    raiseApiError(400, 'VALIDATION_ERROR', parsed.error.issues.map((i) => i.message).join('；'))
  }
  const { username, password } = parsed.data

  const db = getUserDb()
  const user = db.select().from(users).where(eq(users.username, username)).get()
  if (!user || !(await verifyPassword(user.passwordHash, password))) {
    raiseApiError(401, 'UNAUTHORIZED', '用户名或密码错误')
  }

  const roles = db
    .select({ role: userRoles.role })
    .from(userRoles)
    .where(eq(userRoles.userId, user.id))
    .all()
    .map((r) => r.role)

  const sessionUser = {
    id: user.id,
    username: user.username,
    nickname: user.nickname ?? undefined,
    roles,
  }
  await setUserSession(event, { user: sessionUser })

  return { user: { ...sessionUser, nickname: user.nickname ?? null } }
})
