/**
 * E2E 全局准备：在 .test-tmp/ 下创建演练库（bank.db + user.db），迁移 + seed 六角色账号。
 * 经 `bun run db:migrate` / `db:seed`（tsx → Node）复用同一套脚本，避免生产库被触碰。
 */
import { execSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import { resolve } from 'node:path'

const TMP_DB_DIR = resolve(process.cwd(), '.test-tmp')

export default async function globalSetup() {
  rmSync(TMP_DB_DIR, { recursive: true, force: true })

  const env = {
    ...process.env,
    BANK_DB_PATH: resolve(TMP_DB_DIR, 'bank.db'),
    USER_DB_PATH: resolve(TMP_DB_DIR, 'user.db'),
  }

  execSync('bun run db:migrate', { stdio: 'inherit', env })
  execSync('bun run db:seed', { stdio: 'inherit', env })
  // 导入真题数据（questions/figures/groups/tags/考点/FTS5）到演练库 bank.db
  execSync('bun run db:import', { stdio: 'inherit', env })
}
