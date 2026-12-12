# M0 进度日志

## 会话 1（2026-12-12）— M0 全部任务完成

### 已完成
1. **脚手架**：Nuxt 4.7.1 项目（手工脚手架，依赖按技术栈锁定），Tailwind v4 + shadcn-vue/nuxt + Pinia + nuxt-auth-utils。
2. **双库 Schema**：bank.db 10 表 + user.db 7 表（Drizzle），drizzle-kit 生成迁移，`db:migrate` 应用。
3. **权限矩阵**：`shared/permissions.ts` 六角色 × 11 能力，与需求 5.10 逐条一致。
4. **认证**：nuxt-auth-utils 密封会话 + scrypt，`auth.ts`/`audit.ts` 中间件，login/logout/me/admin API，6 账号 seed。
5. **服务接口**：`stats.ts`（含校验红线 `validateYearScoreTotals`）、`recommend.ts`（四类推荐 + 理由模板 + 降级链）。
6. **测试基建**：vitest + playwright（3 浏览器）+ test/fixtures；L1 单测 16 条、L4 E2E 10 条。
7. **标注手册**：docs/小黑学地理_标注手册.md（4 个跨点样例）。
8. **CI**：.github/workflows/ci.yml（unit + e2e 双 job）；README/.gitignore/.env.example。

### 验证结果
- `bun run typecheck` ✅ 全绿
- `bun run test` ✅ 16 passed
- `bun run test:e2e:chrome` ✅ 10 passed
- `bun run test:e2e`：chromium 10 ✅ + webkit 10 ✅；firefox 本地启动失败（macOS headless profile 环境问题，见 findings#5，CI Linux 可跑）
- `bun run build` ✅（Nitro 23.10 MB，better-sqlite3 正确外置）
- 冒烟测试：login → /api/me → /api/admin/users(403) → audit_log 留痕 ✅ 全通

### 状态
- M0 全部阶段 complete
- 待办：标注手册需内容负责人人工确认（验收 3 人工项）；CI 需推 GitHub 后验证（本机无 git remote）

## 会话 2（2026-12-12）— M1 数据入库（真题库部分）

### 已完成
1. **解析器** `scripts/ingest/parse_builds.py`：从 12 套 build 脚本（两种格式）提取题目/图/题组，输出 `docs/data/out/{year}.json`。
2. **导入器** `scripts/ingest/import-data.ts`（tsx→Node，better-sqlite3 不跑 Bun）：写 `data/bank.db`。
3. **数据**：267 题 / 135 图 / 71 题组，12 套卷每年分值合计 == 100 分；图缺题 2017_11 显式标记。
4. **Schema 微调**：`questions.ability_level` 改可空（标注阶段填充）。

### 验证
- 267 题与《答案总表》逐条一致；135 图与需求「插图 135」完全一致。
- 题型分布：单选 156 / 简答 101 / 作图 6 / 论述 4；开放题（2022—2025 第 20 题）is_open=1。

### 待办（M1 缺口）
- 标注为「manual-draft」草稿，需内容管理员逐题审核改判。
- 2021/2024 非选择题小题分值按大题总分均分（需复核）。
- 题目标注字段（能力层级/情境/区域/图像类型/难度/考点）留空待标注。

## 会话 3（2026-12-12）— 知识体系树导入 + 草稿标注

### 已完成
1. **知识体系树导入**：`parse_knowledge_tree.py` 解析 `docs/data/考标/地理高考知识体系.md`（用户补充的源文件）→ 224 节点（根 1 + 模块 5 + 主题 21 + 专题 52 + 知识点 145），module_code 与 node_code 首段一致。
2. **草稿标注**：`annotate_manual.py` 按学科知识对 267 题人工初标（1 主 + 0—2 次），产出 question_tags.json（319 标签），`tagged_by='manual-draft'`。
3. **导入器扩展**：import-data.ts 支持 knowledge_nodes + question_tags。

### 验证
- **校验红线通过**：每年「主节点分值合计 == 100 分」；267 题全部有主标签（无「未打标」残留）。
- 224 节点层级 0/1/2/3/4 = 1/5/21/52/145。

### 待办
- 内容管理员审核标注草稿（`tagged_by='manual-draft'`）。
- 丢弃了 keyword 自动匹配草稿（annotate_draft.py，噪声大），保留人工草稿。

## 会话 4（2026-12-12）— 补字段 + 校对材料

### 已完成（补充）
1. **考点表** `annotate_supplement.py`：设计 33 个考点（五大模块两级）+ 5 模块条目 → `exam_points`（38 行）；`question_points` 题↔考点 267 条。
2. **题目标注字段**：能力层级（识记/理解/应用/评价）、难度（易/中/难）、区域（中国 161/世界 86/北京本地 20）、图像类型、情境主题、开放题 rubric（4 题）。
3. 导入器扩展：exam_points + question_points + 字段合并进 questions。

### 已完成（校对材料）
- 生成 `docs/data/out/annotation_review.md`（267 题可读审核清单：主/次节点名 + 题干节选）。

### 验证
- 缺区域 0、缺考点 0；38 考点 / 267 题考点关联全部入库。

### 待办
- **校对标注草稿**：manual-draft 为第一遍人工初标，尤其 2014—2018 旧卷仅靠题干节选，需内容管理员按 annotation_review.md 逐题改判；我据反馈修正。
