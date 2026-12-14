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
  // 限制并行 worker 数，缓解共享 Nitro 服务上 scrypt 登录校验并发超时
  workers: process.env.CI ? 2 : 3,
  // 本地也重试 1 次，缓解并行负载下 scrypt 登录校验偶发超时
  retries: process.env.CI ? 2 : 1,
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
        NUXT_APP_SECRET: 'e2e-test-only-app-secret-000000000000000000',
      },
    },
  },

  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, testIgnore: /a11y\.spec\.ts/ },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] }, testIgnore: /a11y\.spec\.ts/ },
    { name: 'webkit', use: { ...devices['Desktop Safari'] }, testIgnore: /a11y\.spec\.ts/ },
    { name: 'a11y', use: { ...devices['Desktop Chrome'] }, testMatch: /a11y\.spec\.ts/ },
  ],
})
