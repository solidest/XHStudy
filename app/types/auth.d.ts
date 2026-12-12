import type { Role } from '#shared/types'

declare module '#auth-utils' {
  interface User {
    id: string
    username: string
    nickname?: string
    roles: Role[]
  }
}

export {}
