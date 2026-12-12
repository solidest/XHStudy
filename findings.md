# M0 研究记录

## 关键事实（来自四份规范文档）

### 版本锁定（技术栈说明书 §1）
- bun 1.3.13（开发侧）/ Node（生产）| Nuxt 4.7.1 / Nitro 2.14 / h3 1 | TS 5.9.x（锁 5.x）
- Vue 3.5.47 | Tailwind v4 4.3.5（@tailwindcss/vite）| shadcn-vue + shadcn-nuxt 2.9.0
- VueUse 15.1.0 | Pinia 4.1.0 | SQLite WAL | Drizzle 0.45.4 / drizzle-kit 0.31.11 | better-sqlite3 13.2.0
- Zod 4.6.7 | ECharts 6.1.0 / vue-echarts 8.3.2 | docx 9.16.2 | Playwright 1.66.0
- nuxt-auth-utils 0.6.4 | mammoth 1.13.1 | Vitest 5.1.2 / @nuxt/eslint 1.17.0

### 权限矩阵（需求 5.10 + 详细设计 5.2，六角色）
角色：guest / student / teacher / researcher / content_admin / sys_admin

| 能力 | guest | student | teacher | researcher | content_admin | sys_admin |
|---|---|---|---|---|---|---|
| 检索/查看/统计 (question:view) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| 解析可见 (answer:view) | 🔧可配 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 个人数据 (personal:use) | — | ✅ | ✅ | — | — | — |
| 组卷导出 (paper:export) | — | — | ✅ | 只读(paper:view) | ✅ | — |
| 智能组卷 (paper:recommend) | — | — | ✅ | — | ✅ | — |
| 打标申报 (tag:suggest) | — | — | ✅ | — | — | — |
| 分析导出表格 (analysis:export) | — | — | ✅ | ✅ | ✅ | — |
| 题库/体系/教程增删改 (content:manage) | — | — | — | — | ✅ | — |
| 账号角色分配 (user:manage) | — | — | — | — | — | ✅ |
| 审计查看 (audit:view) | — | — | — | — | — | ✅ |

### 分库（详细设计 1.1）
- bank.db（只读为主，写=内容管理员）：题目、知识体系树、考点、教程、标注、插图元数据
- user.db（读写，本人/系统）：账号、角色、收藏、错题、作答、推荐画像、审计
- 附件不入库：storage/figures/{year}/，DB 只存相对路径 + 宽高 + figure_missing

### bank.db 表（详细设计 1.2，10 表）
knowledge_nodes / node_aliases / exam_points / questions / figures / question_tags / question_points / question_groups / tutorials / audit_log

### user.db 表（详细设计 1.3，7 表）
users / user_roles / favorites / mistakes / answers / review_reminders / audit_log

### 统计口径（CLAUDE.md + 详细设计 2.1）
- stats.ts 唯一实现，产出 NodeQuestionYearFact[] = { node_code, year, primary_score, primary_count, coccur_set }
- 一题一计：分值只归 primary；secondary 不计分值只参与共现/覆盖度
- 共现按题组（group_id 一单位，同组两节点同现计 1 次），默认阈值 ≥2
- 校验红线：任一年主节点分值合计 == 卷面总分（约 100），不符阻断报差额
- 卷型：文综（≤2019 单选 4 分）vs 等级考（≥2020 单选 3 分 + 5 非选）

### 术语红线
用「知识体系」禁「考纲」「大纲」；考点 ≠ 体系节点（无外键不映射）；零命中节点 ≠ 数据缺失；产品名「小黑学地理」全称。

### 关键数字
题 271 / 解析 252 / 插图 135；知识体系 224 节点（5 模块 + 21 二级 + 52 三级 + 145 四级 + 根）

## 实施中发现的环境/技术问题（重要）

### 1. better-sqlite3 在 Bun 下崩溃（NAPI 不兼容）
- 现象：`bun run server/db/migrate.ts` → `NAPI FATAL ERROR: Error::New napi_get_last_error_info`，Bun 崩溃。
- 确认：`node -e "require('better-sqlite3')"` 正常，最小 bun 脚本也崩——是 Bun 1.3.13 与 better-sqlite3 13.2.0 的 NAPI bug，非代码问题。
- 解决：`nuxt` CLI 带 `#!/usr/bin/env node` shebang → `bun run dev/build` 实际在 **Node** 下跑，服务端 better-sqlite3 正常；独立脚本（migrate/seed）改经 `tsx`（Node）运行。
- 结论：符合技术栈「bun 仅开发侧 / Node 生产」的预判（风险 1）。

### 2. nuxi init 模板下载失败（raw.githubusercontent.com 被重置）
- 现象：`nuxi init` 拉取模板时连接被重置（网络环境）。
- 解决：改为手工脚手架（package.json / nuxt.config / app 结构），依赖经 bun registry 正常安装。

### 3. nuxt-auth-utils 0.6.x 配置 API 变更
- `runtimeConfig.session.password` 已废弃 → 改用 `runtimeConfig.appSecret`（`NUXT_APP_SECRET`）。
- `clear()` 签名变为 0 参（旧 `clear({ redirect })` 报 TS2554）。
- 密码散列用 `@adonisjs/hash` Scrypt（PHC 格式），`hashPassword`/`verifyPassword` 由模块自动导入（仅 Nitro 上下文），独立脚本需直接 `@adonisjs/hash`。

### 4. vue-router 版本冲突
- 显式 `vue-router@^4.5.0` 与 Nuxt 4.7.1 内置依赖 `vue-router@^5.5.3` 冲突，导致 vue-tsc 报 `vue-router/volar/sfc-route-blocks` 未导出。
- 解决：从 package.json 移除显式 vue-router，交由 Nuxt 管理（vue-router 5.x）。

### 5. Playwright Firefox 在 macOS 27 无法启动（环境问题）
- 现象：chromium + webkit 全部通过（10/10 × 2），firefox 在 `browserType.launch` 即失败：`You are running in headless mode. Could not find profile folder.`（进程退出码 1）。
- 性质：**浏览器启动失败**（非测试代码问题）；TMPDIR 改 /tmp 无效。系 Firefox Nightly headless 在新版 macOS（Darwin 27）的 profile 兼容问题。
- 影响：本地 `test:e2e`（3 浏览器）中 firefox 项目红；**Linux CI 中 Firefox headless 正常**，全矩阵在 CI 跑通。本地可用 `test:e2e:chrome` 或 `--project=chromium --project=webkit`。
- 结论：M0 验收以 chromium（主）+ webkit（抽查）通过为准，firefox 留 CI 回归。

### 6. 浏览器下载源
- Playwright 官方 CDN 在此网络环境慢/断，需 `PLAYWRIGHT_DOWNLOAD_HOST=https://npmmirror.com/mirrors/playwright/` 加速 chromium/firefox；webkit 用官方 CDN 反而可下。

## 实现口径备忘
- 错误码扩展：详细设计 §6.2 未列 401，新增 `UNAUTHORIZED`（未登录）与 `FORBIDDEN`（越权）区分，401/403 语义对齐验收 8。
- 「组卷导出·教研员只读」落地为 `paper:view` 能力（可预览、不可导出）。
- 会话存储 `{ id, username, nickname, roles }`（密封 cookie），roles 由登录时从 user.db 载入；服务端 RBAC 以密封会话中的 roles 为准（不可篡改）。
