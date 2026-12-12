import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  schema: './server/db/schema.user.ts',
  out: './drizzle/user',
  dialect: 'sqlite',
  dbCredentials: {
    url: process.env.USER_DB_PATH || './data/user.db',
  },
  verbose: true,
  strict: true,
})
