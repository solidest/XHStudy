<script setup lang="ts">
definePageMeta({ middleware: 'auth' })

interface AdminUser {
  id: string
  username: string
  nickname: string | null
}

interface TagSuggestion {
  id: number
  questionId: string
  stem: string
  nodeCode: string
  nodeName: string
  role: string
  scope: string | null
  kbVersion: string
  suggestedBy: string
  createdAt: string | null
}

interface AuditItem {
  id: number
  actorId: string | null
  action: string
  target: string | null
  detail: string | null
  createdAt: string | null
}

const { can } = useRole()
const canManageUsers = computed(() => can('user:manage'))
const canManageContent = computed(() => can('content:manage'))
const canViewAudit = computed(() => can('audit:view'))

// 仅系统管理员请求账号；非管理员不请求，避免越权 403 污染审计日志
const { data, error } = await useAsyncData<{ users: AdminUser[] }>('admin-users', async () => {
  if (!canManageUsers.value) return { users: [] as AdminUser[] }
  return await $fetch<{ users: AdminUser[] }>('/api/admin/users')
})
const users = computed<AdminUser[]>(() => data.value?.users ?? [])

// 打标审核队列（内容管理员）
const suggestions = ref<TagSuggestion[]>([])
const suggestionError = ref('')
async function loadSuggestions() {
  if (!canManageContent.value) return
  suggestions.value = (await $fetch<{ items: TagSuggestion[] }>('/api/admin/tag-suggestions')).items
}
async function reviewSuggestion(id: number, decision: 'approved' | 'rejected') {
  try {
    await $fetch(`/api/admin/tag-suggestions/${id}/review`, { method: 'POST', body: { decision } })
    suggestions.value = suggestions.value.filter((s) => s.id !== id)
  } catch (e) {
    const err = e as { data?: { data?: { error?: { message?: string } }; error?: { message?: string }; statusMessage?: string } }
    suggestionError.value = err.data?.data?.error?.message || err.data?.error?.message || err.data?.statusMessage || '审核失败'
  }
}

// 审计日志（系统管理员）
const audits = ref<AuditItem[]>([])
async function loadAudits() {
  if (!canViewAudit.value) return
  audits.value = (await $fetch<{ items: AuditItem[] }>('/api/admin/audit')).items
}

onMounted(() => {
  void loadSuggestions()
  void loadAudits()
  void loadSettings()
})

// 后台设置（游客解析可见开关）
const settings = ref<{ guestCanViewAnswers: boolean }>({ guestCanViewAnswers: true })
const settingsSaved = ref(false)
async function loadSettings() {
  if (!canManageContent.value) return
  try {
    settings.value = await $fetch('/api/admin/settings')
  } catch { /* ignore */ }
}
async function saveSettings() {
  await $fetch('/api/admin/settings', { method: 'POST', body: settings.value })
  settingsSaved.value = true
}

// 批量打标
const batchTag = reactive({ questionIds: '', nodeCode: '', role: 'secondary' as 'primary' | 'secondary', kbVersion: 'v1.0' })
const batchTagResult = ref('')
async function submitBatchTag() {
  const ids = batchTag.questionIds.split(/[\s,，]+/).map((s) => s.trim()).filter(Boolean)
  if (!ids.length || !batchTag.nodeCode) return
  const r = await $fetch<{ applied: number; total: number }>('/api/admin/questions/batch-tag', {
    method: 'POST',
    body: { questionIds: ids, nodeCode: batchTag.nodeCode, role: batchTag.role, kbVersion: batchTag.kbVersion },
  })
  batchTagResult.value = `已打标 ${r.applied}/${r.total} 题`
}

// 知识体系回滚
const rollbackResult = ref('')
async function doRollback() {
  const r = await $fetch<{ rolledBack: boolean; kbVersion?: string }>('/api/admin/knowledge/rollback', { method: 'POST' })
  rollbackResult.value = r.rolledBack ? `已回滚到 ${r.kbVersion}` : '无可用快照'
}

// 知识体系整版替换（四类差异逐条确认）
interface ReplaceDiff {
  added: string[]
  renamed: { code: string; from: string; to: string }[]
  deleted: string[]
  moved: { code: string; from: string; to: string }[]
}
const replaceNodesText = ref('')
const replaceDiff = ref<ReplaceDiff | null>(null)
const confirmedKeys = ref<Set<string>>(new Set())
const replaceError = ref('')
const replaceResult = ref('')

async function loadCurrentNodesForReplace() {
  const r = await $fetch<{ nodes: unknown[] }>('/api/admin/knowledge/nodes')
  replaceNodesText.value = JSON.stringify(r.nodes, null, 2)
}
async function previewReplace() {
  replaceError.value = ''
  replaceResult.value = ''
  let nodes: unknown[]
  try {
    nodes = JSON.parse(replaceNodesText.value)
  } catch {
    replaceError.value = 'JSON 解析失败'
    return
  }
  const r = await $fetch<{ diff: ReplaceDiff }>('/api/admin/knowledge/replace', { method: 'POST', body: { nodes, kbVersion: 'v-next', apply: false } })
  replaceDiff.value = r.diff
  confirmedKeys.value = new Set([
    ...r.diff.added.map((c) => `added:${c}`),
    ...r.diff.renamed.map((c) => `renamed:${c.code}`),
    ...r.diff.deleted.map((c) => `deleted:${c}`),
    ...r.diff.moved.map((c) => `moved:${c.code}`),
  ])
}
function toggleConfirm(key: string) {
  const s = new Set(confirmedKeys.value)
  if (s.has(key)) s.delete(key)
  else s.add(key)
  confirmedKeys.value = s
}
async function applyReplace() {
  replaceError.value = ''
  replaceResult.value = ''
  if (!replaceDiff.value) return
  const nodes = JSON.parse(replaceNodesText.value) as Array<Record<string, unknown>>
  const current = (await $fetch<{ nodes: Array<Record<string, unknown>> }>('/api/admin/knowledge/nodes')).nodes
  const newMap = new Map(nodes.map((n) => [n.nodeCode as string, n]))
  const confirmed = confirmedKeys.value
  const diff = replaceDiff.value

  // 从当前树出发，仅应用已逐条确认的变更
  let result = current.map((n) => ({ ...n }))
  result = result.filter((n) => !(diff.deleted.includes(n.nodeCode as string) && confirmed.has(`deleted:${n.nodeCode}`)))
  for (const code of diff.added) {
    if (confirmed.has(`added:${code}`) && newMap.has(code)) result.push(newMap.get(code)!)
  }
  result = result.map((n) => {
    const code = n.nodeCode as string
    if (confirmed.has(`renamed:${code}`) && newMap.has(code)) n.name = newMap.get(code)!.name
    if (confirmed.has(`moved:${code}`) && newMap.has(code)) n.parentCode = newMap.get(code)!.parentCode
    return n
  })

  const r = await $fetch<{ applied: boolean; errors?: string[] }>('/api/admin/knowledge/replace', { method: 'POST', body: { nodes: result, kbVersion: 'v-next', apply: true } })
  replaceResult.value = r.applied ? '替换已应用' : (r.errors?.join('；') || '校验失败')
  if (r.applied) replaceDiff.value = null
}
</script>

<template>
  <section class="space-y-6">
    <h1 data-testid="admin-title" class="text-2xl font-bold">后台管理</h1>

    <p v-if="!(canManageUsers || canManageContent || canViewAudit)" data-testid="admin-forbidden" class="text-sm text-destructive">
      无后台管理权限
    </p>

    <!-- 打标审核队列（内容管理员） -->
    <section v-if="canManageContent" class="space-y-3">
      <h2 data-testid="admin-review-title" class="text-lg font-semibold">打标审核队列</h2>
      <p v-if="suggestionError" data-testid="admin-review-error" class="text-sm text-destructive">{{ suggestionError }}</p>
      <p v-if="!suggestions.length" data-testid="admin-review-empty" class="text-sm text-muted-foreground">暂无待审打标建议</p>
      <div v-for="s in suggestions" :key="s.id" data-testid="admin-review-item" class="space-y-1 rounded-lg border p-3 text-sm">
        <div class="flex items-center justify-between gap-3">
          <span class="font-mono text-xs">{{ s.questionId }}</span>
          <span class="rounded bg-secondary px-1.5 py-0.5 text-xs">{{ s.role }}</span>
          <span class="text-muted-foreground">建议人 {{ s.suggestedBy }}</span>
        </div>
        <p class="truncate text-muted-foreground">{{ s.stem }}</p>
        <p class="text-xs">→ {{ s.nodeCode }} {{ s.nodeName }}（kb {{ s.kbVersion }}）</p>
        <div class="flex gap-2">
          <button data-testid="admin-review-approve" class="rounded border px-2 py-1 text-green-700 hover:bg-secondary" @click="reviewSuggestion(s.id, 'approved')">通过</button>
          <button data-testid="admin-review-reject" class="rounded border px-2 py-1 text-red-700 hover:bg-secondary" @click="reviewSuggestion(s.id, 'rejected')">驳回</button>
        </div>
      </div>
    </section>

    <!-- 后台设置 + 内容管理（内容管理员） -->
    <section v-if="canManageContent" class="space-y-3">
      <h2 data-testid="admin-settings-title" class="text-lg font-semibold">后台设置</h2>
      <label class="flex items-center gap-2 text-sm">
        <input v-model="settings.guestCanViewAnswers" type="checkbox" data-testid="setting-guest-answer" class="h-4 w-4" @change="saveSettings" >
        游客可查看答案/解析
      </label>
      <p v-if="settingsSaved" data-testid="setting-saved" class="text-xs text-muted-foreground">已保存</p>

      <h3 class="pt-2 text-base font-semibold">批量打标</h3>
      <div class="flex flex-wrap items-end gap-2 text-sm">
        <input v-model="batchTag.questionIds" data-testid="batch-tag-ids" placeholder="题号（空格/逗号分隔）" class="rounded border px-2 py-1" >
        <input v-model="batchTag.nodeCode" data-testid="batch-tag-node" placeholder="节点编码" class="rounded border px-2 py-1" >
        <select v-model="batchTag.role" data-testid="batch-tag-role" class="rounded border px-2 py-1">
          <option value="primary">主标签</option>
          <option value="secondary">次标签</option>
        </select>
        <button data-testid="batch-tag-submit" class="rounded border px-2 py-1 hover:bg-secondary" @click="submitBatchTag">提交</button>
      </div>
      <p v-if="batchTagResult" data-testid="batch-tag-result" class="text-xs text-muted-foreground">{{ batchTagResult }}</p>

      <h3 class="pt-2 text-base font-semibold">知识体系</h3>
      <button data-testid="knowledge-rollback" class="rounded border px-2 py-1 text-sm hover:bg-secondary" @click="doRollback">回滚到最近快照</button>
      <p v-if="rollbackResult" data-testid="rollback-result" class="text-xs text-muted-foreground">{{ rollbackResult }}</p>

      <div class="space-y-2 border-t pt-2">
        <div class="flex items-center gap-2">
          <button data-testid="replace-load" class="rounded border px-2 py-1 text-sm hover:bg-secondary" @click="loadCurrentNodesForReplace">加载当前节点</button>
          <button data-testid="replace-preview" class="rounded border px-2 py-1 text-sm hover:bg-secondary" @click="previewReplace">预览差异</button>
        </div>
        <textarea v-model="replaceNodesText" data-testid="replace-textarea" rows="6" class="w-full rounded border p-2 font-mono text-xs" placeholder="粘贴新知识体系节点 JSON 数组" />
        <p v-if="replaceError" data-testid="replace-error" class="text-xs text-destructive">{{ replaceError }}</p>

        <!-- 四类差异逐条确认 -->
        <div v-if="replaceDiff" data-testid="replace-diff" class="space-y-2 text-sm">
          <div v-if="replaceDiff.added.length">
            <p class="text-xs font-semibold">新增（{{ replaceDiff.added.length }}）</p>
            <label v-for="c in replaceDiff.added" :key="`added:${c}`" class="flex items-center gap-1 text-xs">
              <input type="checkbox" :checked="confirmedKeys.has(`added:${c}`)" @change="toggleConfirm(`added:${c}`)" > {{ c }}
            </label>
          </div>
          <div v-if="replaceDiff.renamed.length">
            <p class="text-xs font-semibold">改名（{{ replaceDiff.renamed.length }}）</p>
            <label v-for="r in replaceDiff.renamed" :key="`renamed:${r.code}`" class="flex items-center gap-1 text-xs">
              <input type="checkbox" :checked="confirmedKeys.has(`renamed:${r.code}`)" @change="toggleConfirm(`renamed:${r.code}`)" > {{ r.code }}：{{ r.from }} → {{ r.to }}
            </label>
          </div>
          <div v-if="replaceDiff.deleted.length">
            <p class="text-xs font-semibold text-red-600">删除（{{ replaceDiff.deleted.length }}）</p>
            <label v-for="c in replaceDiff.deleted" :key="`deleted:${c}`" class="flex items-center gap-1 text-xs">
              <input type="checkbox" :checked="confirmedKeys.has(`deleted:${c}`)" @change="toggleConfirm(`deleted:${c}`)" > {{ c }}
            </label>
          </div>
          <div v-if="replaceDiff.moved.length">
            <p class="text-xs font-semibold">移动（{{ replaceDiff.moved.length }}）</p>
            <label v-for="m in replaceDiff.moved" :key="`moved:${m.code}`" class="flex items-center gap-1 text-xs">
              <input type="checkbox" :checked="confirmedKeys.has(`moved:${m.code}`)" @change="toggleConfirm(`moved:${m.code}`)" > {{ m.code }}：{{ m.from }} → {{ m.to }}
            </label>
          </div>
          <button data-testid="replace-apply" class="rounded border px-2 py-1 text-sm text-primary hover:bg-secondary" @click="applyReplace">应用已确认变更</button>
        </div>
        <p v-if="replaceResult" data-testid="replace-result" class="text-xs text-muted-foreground">{{ replaceResult }}</p>
      </div>
    </section>

    <!-- 账号列表（系统管理员） -->
    <template v-if="canManageUsers">
      <section class="space-y-3">
        <h2 data-testid="admin-users-title" class="text-lg font-semibold">账号列表</h2>
        <p v-if="error" data-testid="admin-error" class="text-sm text-destructive">加载失败（{{ error?.statusCode }}）</p>
        <div v-else data-testid="admin-user-list" class="space-y-2">
          <div
            v-for="u in users"
            :key="u.id"
            data-testid="admin-user-row"
            class="flex items-center justify-between rounded-lg border p-3 text-sm"
          >
            <span>{{ u.username }}</span>
            <span class="text-muted-foreground">{{ u.nickname || '—' }}</span>
          </div>
        </div>
      </section>

      <!-- 审计日志（系统管理员） -->
      <section class="space-y-3">
        <h2 data-testid="admin-audit-title" class="text-lg font-semibold">审计日志</h2>
        <p v-if="!audits.length" data-testid="admin-audit-empty" class="text-sm text-muted-foreground">暂无审计记录</p>
        <div v-for="a in audits" :key="a.id" data-testid="admin-audit-row" class="flex items-center gap-3 rounded-lg border p-2 text-xs">
          <span class="shrink-0 rounded bg-secondary px-1.5 py-0.5">{{ a.action }}</span>
          <span class="truncate">{{ a.target }}</span>
          <span class="truncate text-muted-foreground">{{ a.detail }}</span>
          <span class="ml-auto shrink-0 text-muted-foreground">{{ a.createdAt }}</span>
        </div>
      </section>
    </template>
  </section>
</template>
