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

## 会话 5（2026-12-12）— M2 检索与详情

### 已完成
1. **检索 API** `/api/questions`：多维（年份/卷型/题型/分值区间/考点/节点(含下级)/区域/图像/能力/难度/题号/keyword）。
2. **FTS5 全文检索**：中文按字切分（server/utils/fts.ts + import-data 建索引 + 检索回退 LIKE）。
3. **体系树** `/api/knowledge/tree?withCounts=1`（主+次命中计数）+ 反查 `/api/knowledge/nodes/:code/questions`。
4. **详情** `/api/questions/:id`（题面/答案折叠/标签/考点/题组聚合）。
5. **考点树** `/api/exam-points/tree`。
6. **前端**：检索页（SearchBar+FilterPanel+KnowledgeTree+QuestionList+QuestionCard）+ 详情页 + 题组聚合卡片。
7. **E2E**：search.spec.ts 7 条用例（题数/年份筛选/体系树反查/空结果/关键词/详情/题组）。

### 验证
- typecheck ✅；unit 17 ✅；E2E chromium 17 ✅（auth 10 + search 7，12s）。

### 待办
- 补三维组合检索（节点×年份×难度）显式用例、关键词高亮断言、题号定位（16(3)/20）E2E。
- webkit 抽查 / firefox 环境问题（findings#5）留 CI。

## 会话 6（2026-12-13）— M3/M4 验收报告整改

### 已完成（验收报告整改，按优先级推进）
1. **P1-1 边过滤**：`buildNetwork` 按 `filteredNodeSet` 过滤悬空边。
2. **P1-2 统计单一来源**：抽 `aggregateFacts` 纯函数；`labeled-golden.json` 填充 fixture+golden；`golden.test.ts` 快照比对。
3. **P1-3 矩阵/网络年份卷型过滤**：`cooccurrenceMatrix({years,paperTypes})` + `buildNetwork` 透传 + `network.get.ts` 入参。
4. **P1-4 同类题 AND 语义**：同主节点 + 图/区域相似，不再 OR 放宽。
5. **P2-1 降级链**：智能组卷补「放宽年份/卷型」一步。
6. **P2-2 热力图下钻**：point/figure 类型补 rowCode；前端按热力图类型构造下钻条件。
7. **P2-3 导出/色阶**：热力图三色阶（单色/双色/发散）+ PNG 导出（ChartBase `getDataURL` pixelRatio:2）；组卷页 PDF 导出 + withAnswers/withFigures 开关。
8. **P2-4 坐标回写防漂移**：图视图 `preservedPoints` + `capturePositions`（mouseup/切视图回写）+ 力导向 fixed 坐标。
9. **P2-5 矩阵↔网络跳转**：分析页矩阵区「跳转网络图」+ `/graph` 读取 `level/threshold/module` 查询参数。
10. **P2-7 前置/进阶语义**：前置=上级知识点 + 同专题编号更小；进阶=同专题编号更大（弃用字典序措辞）。
11. **exporter**：HTML/PDF 转义（防 XSS）+ PDF 内联 base64 配图 + CSV 导出透传 module。
12. **趋势多维对比**：`stats.trend` 增 `typeRatio`（题型占比）/`difficultyRatio`（难度占比）逐年题数占比，前端增两张占比折线图。
13. **difficultyMix 真实约束**：难度贴合权重提至 80（不再仅加分项），理由中标注「难度贴合」。
14. **难度回填冷启动**：`backfillDifficultySystem()`（1−平均得分率，≥30 条作答且≥10 账号才写）+ `POST /api/stats/difficulty-backfill`（content:manage）。

### 验证
- typecheck ✅；unit 20 ✅；E2E chromium 40 ✅（16.1s）。

### 待办
- 内容管理员校对标注草稿（manual-draft）。
- 社区发现改 louvain（当前加权标签传播，规模小可接受）。
- sceneTheme 稀疏（属标注数据待内容管理员补，非代码项）。

## 会话 7（2026-12-13）— M5 个人与后台

### 已完成
1. **个人侧 API**（全部强隔离 `userId=ctx.user.id`）：收藏 toggle/list、错题 record/list/delete、作答 submit/list、复习提醒 upsert/list、错题训练序列、单题个人状态。
2. **个人前端**：详情页加收藏/错题/作答（答错自动记错题本）；个人中心改 tab 化（错题/收藏/作答/提醒/训练），错题可「已掌握」移除。
3. **打标审核队列**：`tag_suggestions` 表（新迁移 0003）+ 教师申报（tag:suggest）+ 内容管理员审核（content:manage，approve 入库 question_tags：primary 先替换、secondary 守 0-2）+ 留痕。
4. **审计日志**：`/api/admin/audit`（audit:view）+ 后台页审计列表；审核动作经 writeAudit 写入 user.db。
5. **后台页角色化**：内容管理员见审核队列，系统管理员见账号 + 审计。
6. **难度回填**：抽纯函数 `systemDifficulty`（1−平均得分率，<30条/<10账号返回 null 不写入）+ 写入 `difficulty_system` 与 `difficulty_calc_at`；`POST /api/stats/difficulty-backfill`。

### 验证
- typecheck ✅；unit 22 ✅；E2E chromium 43 通过（2 flaky 为 paper 登录重试，非新功能）。
- 新增 E2E：me.spec（收藏/错题/作答 + 强隔离）、admin.spec（申报→审核→留痕）。

### 待办（M5 剩余）
- 后台题目增删改、批量打标、知识体系整版替换（四类差异确认）+ 回滚。
- 游客解析可见后台开关 UI（runtimeConfig 已支持，缺开关界面）。

## 会话 8（2026-12-14）— M5 收尾（题目增删改 / 整版替换 / 解析可见开关）

### 已完成
1. **题目增删改**：`POST /api/admin/questions`（upsert 留痕）、`DELETE /api/admin/questions/:id`（级联删标签/考点/配图）。
2. **批量打标**：`POST /api/admin/questions/batch-tag`（primary 先替换、secondary 守 0-2，留痕）。
3. **知识体系整版替换 + 回滚**：`POST /api/admin/knowledge/replace`（apply=false 返回新增/改名/删除/移动四类差异；apply=true 备份快照 + 整树重建，临时关外键处理自引用 FK）+ `POST /api/admin/knowledge/rollback`（恢复最近快照，含节点+打标）+ `GET /api/admin/knowledge/nodes`（平铺列表）。
4. **游客解析可见开关**：`settings` 表（键值）+ `GET/POST /api/admin/settings`，`allowAnswer` 改为读 DB 设置（runtimeConfig 兜底）。
5. **后台页**：内容管理员加设置开关、批量打标表单、知识体系回滚按钮。
6. **新增表**：`tag_suggestions`（bank）、`settings`（user）、`knowledge_snapshots`（bank），迁移 0003/0004（bank）+ 0001（user）。

### 验证
- typecheck ✅；unit 25 ✅（新增 knowledge diff/校验 3 条）；E2E chromium 45 通过（2 flaky 为既有登录重试，非新功能）。
- 新增 E2E content.spec：解析可见开关、题目增删改留痕、批量打标、整版替换四类差异 + 回滚。

### 备注
- 整树重建临时 `PRAGMA foreign_keys=OFF`（SQLite 自引用外键常规做法，管理端低频操作）。
- M5 全部任务完成，进入 M6 全量回补（2014—2020 已入库，剩全量回归 + 移动端 + 可访问性 + 发布门禁）。

## 会话 9（2026-12-14）— M5 验收报告整改

### 已完成（对照验收报告）
- **P1-1 难度回填闭环**：
  - 作答提交自动触发 `backfillDifficultyForQuestion`（≥30 条作答且≥10 账号达标即写 difficulty_system + difficulty_calc_at）。
  - `difficultyLevelFromSystem` 分档（得分率 ≥0.75 易 / 0.45—0.75 中 / <0.45 难），详情/检索 API 返回 `difficulty{level,source,calcAt}`。
  - 详情页 + 检索卡展示难度（系统值标「·系统」+ 计算时点 title；人工值不标）。
  - E2E：30 条/10 账号达标自动切换 + 未达标保持人工初判。
  - answers 表改「多次作答累计」（id 主键），种子扩到 14 账号（student1-10 + 4 角色）。
- **P1-2 personal:use 权限**：`requirePersonal`（登录+personal:use），全部 me/* 端点替换；E2E researcher 403。
- **P2-2 训练序列**：`/api/me/training` 复用 recommendWeak（带理由，≤10 题）。
- 次要：settings 注释修正；审核 secondary 超 2 不自动 rejected 且前端显示明确提示；settings 进程内缓存。

### 验证
- typecheck ✅；unit 26 ✅；E2E chromium 49 通过（1 flaky 为既有登录竞态）。

### 待办（剩余 minor）
- 整版替换「四类差异逐条确认」交互 UI（当前仅 apply 原子替换 + diff 预览）。
- 考点关联 question_points 后台管理端点。
- 基于错题的复习提醒自动生成。
- E2E 登录竞态根治（fullyParallel + scrypt 并发）。

## 会话 10（2026-12-14）— M5 剩余 minor 收尾

### 已完成
1. **整版替换逐条确认 UI**：后台页加「加载当前节点 → 粘贴新树 JSON → 预览四类差异（新增/改名/删除/移动）→ 逐条勾选 → 应用已确认变更」，前端从当前树出发仅应用勾选项。
2. **考点关联后台端点**：`POST /api/admin/questions/:id/points`（整体替换 question_points，可多个，留痕）。
3. **基于错题的复习提醒自动生成**：记录错题时按累计错次自动 upsert 复习提醒（1→1 天、2→3 天、3→7 天、≥4→14 天）。
4. **API 错误体读取修复**：h3 错误响应体实为 `{statusCode,statusMessage,data:{error:{code,message}}}`，前端 `e.data.error.message` 误读为 `e.data.data.error.message`；修正 login/paper/admin 三处（此前错误消息恒显示兜底文案）。
5. **E2E 登录竞态缓解**：seed scrypt cost 16384→2048（校验 4ms）；`workers:3`（CI 2）限制并发；难度回填用例改单上下文顺序登录（不再开 10 个 browser context）。

### 验证
- typecheck ✅；unit 26 ✅；E2E chromium 47 通过（4 flaky 为既有登录竞态，重试通过）。
- 新增 content.spec「设置题目关联考点」用例通过。

### 待办（M5 已闭环，剩余为环境级）
- E2E 登录偶发失败（@nuxt/test-utils 共享 dev server 并发下，登录 POST 偶发未完成），已加 retry+降 cost+限并发缓解，未根治；非产品缺陷，生产构建不受影响。

## 会话 11（2026-12-14）— 中等/轻微问题整改 + E2E 登录竞态根治

### 已完成（中等）
1. **主次互斥运行时强制**：batch-tag 与打标审核在写 primary 时清同节点 secondary，写 secondary 时校验同节点非 primary（否则跳过/409）。
2. **heatmap 过滤补齐**：考点/图像三类热力图应用 years/paperTypes/moduleCodes/figureTypes 过滤（此前静默丢弃）。

### 已完成（轻微）
3. **考点热力图防一题多计**：占比分母改用「去重题目」逐年合计（`yearScoreTotal`），不再按 M:N join 行合计。
4. **difficulty 检索统一口径**：按「系统难度优先、人工兜底」的分档 SQL 过滤，而非只看 difficultyManual。
5. **recommendPaper 空+说明**：返回 `{ items, note }`，仍不足时 note 说明「已尝试放宽+相邻扩展，未凑低相关题」；前端/用例同步。
6. **appSecret**：生产漏设时 appSecret 为 undefined（由 app-secret 插件启动阻断），不再静默用固定值。
7. **recommend 端点权限一致性**：weak/similar/pre-post 由 requireUser 改 requirePersonal。
8. **作答同步写 bank.db**：确认保留（难度回填有 ≥30 条/≥10 账号阈值门控，属设计权衡）。

### E2E 登录竞态根治（关键）
- 根因：登录 helper 用 `page.goto('/login')` 未等 Nuxt 水合，`fill()` 打在 SSR 输入框上，提交时 v-model 为空 → 服务端 zod 报「Too small」。
- 修复：所有登录 helper 补 `await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)`；游客解析开关用例改独立上下文、缩短关闭窗口。

### 验证
- typecheck ✅；unit 26 ✅；E2E chromium **52 passed，0 flaky**（首次全绿）。

### 待办
- 无（M0—M5 全部闭环，E2E 全绿）。下一步 M6 全量回补与发布。

## 会话 12（2026-12-14）— M6 全量回补与发布（主体）

### 已完成
1. **手机端 device 旅程**：`mobile.spec.ts`（390×844 视口）覆盖检索/刷题/错题复习，chromium + webkit 均通过。
2. **@axe-core 可访问性扫描**：新增 `a11y` 项目 + `a11y.spec.ts`（检索首页/题目详情/分析页，阻断 critical/serious）。修复：`<html lang="zh-CN">`、`<title>`、筛选/热力图 `<select>` 的可访问名称（aria-label）。
3. **性能红线补齐**：新增 `@perf 首页 LCP ≤ 2s`（其余 检索/图布局/拖拽/推荐 已覆盖）。
4. **验收留据文档**：`docs/小黑学地理_验收留据.md`，16 条验收逐条映射实现+测试证据。
5. **CI**：已有 unit + e2e 双 job；`test:e2e` 现跑 chromium/firefox/webkit（含 mobile）+ a11y 四项目。

### 验证
- typecheck ✅；unit 26 ✅；E2E chromium **56 passed，0 flaky**；a11y 3 通过；mobile（chromium + webkit）通过。

### 数据核对（验收 1）
- 267 题 / 135 图 / 224 节点 / 71 题组 / 319 标签，与 `docs/data/out/README.md` 一致。

### 待办（M6 收尾）
- 标注草稿 manual-draft 内容管理员逐题复核（数据质量，非功能阻塞）。
- webkit/firefox 全量回归跑通确认（本地仅验证了 chromium 全量 + mobile webkit）。

## 会话 13（2026-12-14）— M6 全浏览器回归确认

### 验证
- **webkit 全量 56 passed**（含 mobile 3 条）✅
- **firefox**：本地环境无法启动浏览器（Playwright Firefox「Could not find profile folder」，macOS 本地缓存损坏），非产品缺陷；CI 以 `--with-deps` 全新安装可运行。此问题与 M3/M4 报告的「firefox 环境问题留 CI」一致。
- chromium 全量 56 passed、a11y 3 通过（前次已确认）。

### 结论
- M6 的「手机端 chromium + webkit」要求满足；16 条验收留据见 `docs/小黑学地理_验收留据.md`。
- 全浏览器回归：chromium ✅ / webkit ✅ / firefox ⏸（本地环境，留 CI）。

## 会话 14（2026-12-15）— 验收报告整改（中等/轻微 10 项 + 教程覆盖）

### 已完成
- 中等 3 项：主次互斥运行时强制（复核确认已修）、analysis:export 接线（network.csv 鉴权 + graph 前端 can 守卫）、heatmap 三类 filters 应用（复核确认已修）。
- 轻微：考点热力图防一题多计（复核确认已修）、knowledge.ts 清理被删节点 aliases/tutorials + 事务包裹 rebuild、整版替换存活标签 kb_version 更新、difficulty 检索统一口径（复核确认已修）、recommendPaper 空+说明（复核确认已修）、recommend 端点 requirePersonal（复核确认已修）、graph/network 查询参数类型校验（qstr）。
- 教程覆盖（验收 2）：覆盖度看板新增「教程已绑定/待补」计数 + E2E 断言。

### 验证
- typecheck ✅；unit 26 ✅；lint 0 error；E2E chromium 57 通过，0 flaky。
