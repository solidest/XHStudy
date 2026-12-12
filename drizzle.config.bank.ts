import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  schema: './server/db/schema.bank.ts',
  out: './drizzle/bank',
  dialect: 'sqlite',
  dbCredentials: {
    url: process.env.BANK_DB_PATH || './data/bank.db',
  },
  verbose: true,
  strict: true,
})
