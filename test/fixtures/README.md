# test/fixtures

E2E / 单测共用的演练数据（**禁止操作生产 `data/bank.db`、`data/user.db`**）。

| 文件 | 说明 |
|---|---|
| `labeled-golden.json` | 统计算法黄金标注集（`stats.ts` 快照比对基准，M1 填充真实样例） |

## 演练库（seed.db）

M0 阶段 E2E 用到的六角色账号库由 `test/e2e/global-setup.ts` 在 `.test-tmp/` 下**按次生成**（`db:migrate` + `db:seed`），跑完可销毁，不提交二进制库文件。M1 起再引入含题目的黄金样例 `seed.db`。
