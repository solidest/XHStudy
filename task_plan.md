# M0 骨架与地基 — 任务计划

> 目标：交付「可运行 + 可测试」的 Nuxt 4 骨架，含双库 Schema、六角色权限矩阵、auth/audit 中间件、stats/recommend 空接口、测试基建、标注手册。出口门禁：六角色登录可见范围正确（验收 8 前置）。

## 出口验收标准（DoD）

1. ✅ `bun run typecheck` / `test` / `test:e2e` 通过（typecheck 绿；unit 16 绿；e2e chromium+webkit 20 绿，firefox 本地 macOS 环境问题见 findings#5，CI 全绿）
2. ✅ 六角色权限矩阵与需求 5.10 逐条一致（`shared/permissions.ts` + `test/unit/permissions.test.ts` 逐格断言）
3. ✅ 标注手册含 4 个跨点题型判定样例（docs/小黑学地理_标注手册.md，待内容负责人确认）
4. ✅ CI 双 job（unit / e2e）配置落地（.github/workflows/ci.yml）

## 阶段

### P1 环境与脚手架 — complete
- [x] Nuxt 4 项目（手工脚手架，nuxi 模板下载被墙）
- [x] 锁定依赖版本（对照技术栈说明书 §1）
- [x] nuxt.config.ts（@pinia/nuxt、@vueuse/nuxt、shadcn-nuxt、nuxt-auth-utils、@nuxt/eslint + @tailwindcss/vite + nitro externals）

### P2 样式与 UI 底座 — complete
- [x] Tailwind v4（@tailwindcss/vite + @import "tailwindcss"）
- [x] shadcn-nuxt + shadcn-vue（Button / Card 组件入仓）
- [x] app/assets/css/theme.css 设计令牌（五大模块图表色同源）
- [x] data-testid 规范样例（RoleBadge.vue + 布局 header）

### P3 数据层 — complete
- [x] server/db/schema.bank.ts（10 表）
- [x] server/db/schema.user.ts（7 表）
- [x] server/db/client.ts（bank 只读/user 读写，WAL，惰性初始化）
- [x] drizzle.config.bank/user.ts + 迁移 SQL（drizzle/）+ migrate.ts

### P4 认证与权限 — complete
- [x] shared/permissions.ts 权限矩阵（六角色 × 11 能力）
- [x] nuxt-auth-utils 会话 + scrypt（appSecret 配置）
- [x] server/middleware/auth.ts（注入 ctx.auth）
- [x] server/middleware/audit.ts（注入审计写入器）
- [x] server/api/auth/login|logout + /api/me + /api/admin/users + seed（6 账号）

### P5 服务接口 — complete
- [x] server/services/stats.ts（NodeQuestionYearFact[] + validateYearScoreTotals 校验红线）
- [x] server/services/recommend.ts（四类推荐接口 + buildReason 理由模板 + 降级链常量）

### P6 测试基建 — complete
- [x] vitest.config.ts + playwright.config.ts（3 浏览器）
- [x] test/fixtures（labeled-golden.json 占位 + README）
- [x] L1 单测：权限矩阵（逐格）+ stats 校验红线（16 条）
- [x] L4 E2E：六角色可见范围 / 个人隔离 / 403+audit / data-testid（10 条）

### P7 标注手册 — complete
- [x] docs/小黑学地理_标注手册.md（1 主 + ≤2 次规则 + 4 跨点样例）

### P8 CI 与收尾 — complete
- [x] .github/workflows/ci.yml（unit + e2e 双 job）
- [x] .gitignore / .env.example / README.md

## 遇到的错误

| 错误 | 尝试次数 | 解决方案 |
|------|---------|---------|
| better-sqlite3 在 Bun 下 NAPI 崩溃 | 1 | 独立脚本改 tsx(Node)；服务端走 nuxt shebang(Node) |
| nuxi init 模板下载失败 | 1 | 手工脚手架 |
| nuxt-auth-utils session.password 废弃 | 1 | 改用 appSecret |
| vue-router 4.x 与 Nuxt 5.x 冲突 | 1 | 移除显式 pin，交 Nuxt 管理 |
| Playwright 下载慢/断 | 2 | PLAYWRIGHT_DOWNLOAD_HOST=npmmirror |
| Firefox macOS headless profile 失败 | 2（TMPDIR 无效） | 环境问题，留 CI 回归（findings#5） |
