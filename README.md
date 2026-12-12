# 小黑学地理

北京高考地理（2014—2025，12 套卷）真题题库 + 知识体系 + 教程，四类数据（真题—考点—知识体系—教程）贯通，含多维检索、热力图/矩阵/网络等高级分析、组卷导出、规则型推荐、账号权限。

> 仅供个人学习与研究使用。

## 技术栈

Nuxt 4 + Vue 3 + TypeScript（锁 5.9.x）+ Tailwind v4 + shadcn-vue + Pinia + ECharts + SQLite（Drizzle + better-sqlite3）。运行时 Node，bun 仅开发侧。

详见 `docs/`：
- 《需求规格说明书》V1.7
- 《技术栈说明书》V1.1
- 《软件详细设计说明书》V1.0
- 《软件开发计划》V1.0
- 《标注手册》V1.0

## 关键数字

题 267 / 解析 252 / 插图 135；知识体系 224 节点（5 模块 + 21 二级主题 + 52 三级专题 + 145 四级知识点 + 根）；角色 6 个。

## 开始

```bash
bun install          # 安装依赖
bun run db:generate  # 生成迁移（schema 变更后）
bun run db:migrate   # 应用迁移（Node，better-sqlite3 在 Bun 下不稳）
bun run db:seed      # 演练账号（student/teacher/researcher/content_admin/sys_admin）
bun run dev          # 启动开发服务器
```

## 命令

| 命令 | 说明 |
|---|---|
| `bun run typecheck` | 类型检查 |
| `bun run test` | Vitest 单元测试（权限矩阵、统计算法） |
| `bun run test:e2e` | Playwright E2E（全浏览器矩阵） |
| `bun run test:e2e:chrome` | 只跑 chromium |
| `bun run db:generate` / `db:migrate` / `db:seed` | 数据库迁移与演练数据 |

## 测试与数据隔离

E2E 使用 `.test-tmp/` 演练库（`test/e2e/global-setup.ts` 每次生成），**绝不操作生产 `data/bank.db`、`data/user.db`**。定位一律用 `data-testid`。

## 里程碑

M0 骨架与地基 → M1 数据入库（关键路径）→ M2 检索与详情 → M3 分析与网络 → M4 组卷与推荐 → M5 个人与后台 → M6 全量回补与发布。
