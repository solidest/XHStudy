import { resolve } from 'node:path'
import { defineConfig, devices } from '@playwright/test'

// E2E 演练库固定路径：global-setup 在此处创建/迁移/seed，Nuxt 测试服务器经 env 指向此处。
// 绝不触碰生产 data/bank.db、data/user.db。
const TMP_DB_DIR = resolve(process.cwd(), '.test-tmp')

export default defineConfig({
  testDir: 'test/e2e',
  globalSetup: './test/e2e/global-setup.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  timeout: 60_000,
  expect: { timeout: 10_000 },

  use: {
    trace: 'on-first-retry',
    // @nuxt/test-utils 的 Nuxt fixture 配置
    nuxt: {
      rootDir: resolve(process.cwd()),
      env: {
        BANK_DB_PATH: resolve(TMP_DB_DIR, 'bank.db'),
        USER_DB_PATH: resolve(TMP_DB_DIR, 'user.db'),
      },
    },
  },

  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
})
