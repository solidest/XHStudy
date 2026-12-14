<script setup lang="ts">
import { usePaperBasket } from '~/stores/paperBasket'

const basket = usePaperBasket()
const { can } = useRole()

// 自动组卷（支持锁定/替换：锁定题排除后重推荐其余）
const nodeCodes = ref('')
const count = ref(5)
const recommendResult = ref<{ question_id: string; match: string; degraded?: boolean; reason: { primary: string; secondary?: string; bonus?: string } }[]>([])
const lockedIds = ref<Set<string>>(new Set())
const recommendError = ref('')

async function autoPick() {
  recommendError.value = ''
  const codes = nodeCodes.value.split(/[,，\s]+/).filter(Boolean)
  if (!codes.length) return
  try {
    const res = await $fetch<{ items: typeof recommendResult.value; note?: string }>('/api/papers/recommend', {
      method: 'POST',
      body: { nodeCodes: codes, count: count.value, excludeIds: [...lockedIds.value] },
    })
    if (res.note) recommendError.value = res.note
    // 保留锁定的题 + 新推荐的题
    recommendResult.value = [
      ...recommendResult.value.filter((r) => lockedIds.value.has(r.question_id)),
      ...res.items.filter((r) => !lockedIds.value.has(r.question_id)),
    ].slice(0, count.value)
  } catch (e) {
    recommendError.value = (e as { data?: { data?: { error?: { message?: string } }; error?: { message?: string }; statusMessage?: string } })?.data?.data?.error?.message ?? '推荐失败'
  }
}

function toggleLock(qid: string) {
  const next = new Set(lockedIds.value)
  if (next.has(qid)) next.delete(qid)
  else next.add(qid)
  lockedIds.value = next
}

async function addResultToBasket() {
  for (const r of recommendResult.value) {
    const q = await $fetch<{ question: { questionId: string; year: number; questionType: string; score: number; stem: string } }>(`/api/questions/${r.question_id}`)
    basket.add({ questionId: q.question.questionId, year: q.question.year, questionType: q.question.questionType, score: q.question.score, stem: q.question.stem })
  }
}

// 导出
const exporting = ref(false)
const withAnswers = ref(true)
const withFigures = ref(true)

async function doExport(format: 'docx' | 'pdf') {
  if (!basket.items.length) return
  exporting.value = true
  try {
    const res = await $fetch<Blob>('/api/papers/export', {
      method: 'POST',
      body: { questionIds: basket.items.map((i) => i.questionId), withAnswers: withAnswers.value, withFigures: withFigures.value, format },
    })
    const url = URL.createObjectURL(res)
    const a = document.createElement('a')
    a.href = url
    a.download = format === 'docx' ? 'paper.docx' : 'paper.pdf'
    a.click()
    URL.revokeObjectURL(url)
  } finally {
    exporting.value = false
  }
}
</script>

<template>
  <div class="space-y-6">
    <h1 data-testid="paper-title" class="text-2xl font-bold">组卷</h1>

    <!-- 自动组卷 -->
    <section v-if="can('paper:recommend')" data-testid="auto-pick-panel" class="rounded-lg border p-4">
      <h2 class="mb-2 text-sm font-semibold">按知识体系节点自动组卷</h2>
      <div class="flex flex-wrap items-center gap-2 text-sm">
        <input v-model="nodeCodes" data-testid="pick-nodes" placeholder="节点编号（如 3.3.1 或 3.3.1.1,3.4.2.2）" class="w-72 rounded border px-2 py-1" >
        <input v-model.number="count" data-testid="pick-count" type="number" min="1" max="20" class="w-20 rounded border px-2 py-1" >
        <button data-testid="btn-auto-pick" class="rounded bg-primary px-3 py-1 text-primary-foreground" @click="autoPick">自动选题</button>
      </div>
      <p v-if="recommendError" data-testid="pick-error" class="mt-1 text-sm text-destructive">{{ recommendError }}</p>
      <ul v-if="recommendResult.length" data-testid="pick-result" class="mt-2 space-y-1 text-sm">
        <li v-for="r in recommendResult" :key="r.question_id" :data-testid="`pick-item-${r.question_id}`" class="flex items-center gap-2">
          <button :data-testid="`lock-${r.question_id}`" class="rounded border px-1 text-xs" :class="lockedIds.has(r.question_id) ? 'bg-primary/10 text-primary' : ''" @click="toggleLock(r.question_id)">
            {{ lockedIds.has(r.question_id) ? '🔒' : '锁定' }}
          </button>
          <span class="font-mono text-xs">{{ r.question_id }}</span>
          <span class="flex-1 truncate">{{ r.reason.primary }}</span>
          <span v-if="r.degraded" data-testid="degraded-tag" class="rounded bg-amber-100 px-1 text-xs text-amber-700">已跨至相邻知识点</span>
        </li>
      </ul>
      <div v-if="recommendResult.length" class="mt-2 flex gap-2">
        <button data-testid="btn-repick" class="rounded border px-2 py-1 text-xs hover:bg-secondary" @click="autoPick">重新推荐其余</button>
        <button data-testid="btn-add-basket" class="rounded bg-primary px-2 py-1 text-xs text-primary-foreground" @click="addResultToBasket">加入试题篮</button>
      </div>
    </section>

    <!-- 试题篮 -->
    <section data-testid="paper-basket" class="rounded-lg border p-4">
      <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 class="text-sm font-semibold">试题篮（{{ basket.items.length }} 题 / {{ basket.totalScore }} 分）</h2>
        <div class="flex flex-wrap items-center gap-2">
          <label class="text-xs"><input v-model="withAnswers" type="checkbox" data-testid="toggle-answers" > 附答案</label>
          <label class="text-xs"><input v-model="withFigures" type="checkbox" data-testid="toggle-figures" > 附配图</label>
          <button v-if="can('paper:export')" data-testid="btn-export-docx" class="rounded bg-primary px-3 py-1 text-sm text-primary-foreground disabled:opacity-50" :disabled="!basket.items.length || exporting" @click="doExport('docx')">
            {{ exporting ? '导出中…' : '导出 Word' }}
          </button>
          <button v-if="can('paper:export')" data-testid="btn-export-pdf" class="rounded border px-3 py-1 text-sm hover:bg-secondary disabled:opacity-50" :disabled="!basket.items.length || exporting" @click="doExport('pdf')">
            导出 PDF
          </button>
          <button data-testid="btn-clear" class="rounded border px-2 py-1 text-sm hover:bg-secondary" @click="basket.clear">清空</button>
        </div>
      </div>

      <ul v-if="basket.items.length" class="space-y-1">
        <li v-for="(item, i) in basket.items" :key="item.questionId" :data-testid="`basket-item-${item.questionId}`" class="flex items-center gap-2 rounded border p-2 text-sm">
          <span class="font-mono text-xs text-muted-foreground">{{ i + 1 }}</span>
          <span class="font-mono text-xs">{{ item.questionId }}</span>
          <span class="flex-1 truncate">{{ item.stem }}</span>
          <span class="text-xs text-muted-foreground">{{ item.score }} 分</span>
          <button data-testid="basket-up" class="rounded border px-1 text-xs" @click="basket.moveUp(i)">↑</button>
          <button data-testid="basket-down" class="rounded border px-1 text-xs" @click="basket.moveDown(i)">↓</button>
          <button :data-testid="`basket-remove-${item.questionId}`" class="rounded border px-1 text-xs text-destructive" @click="basket.remove(item.questionId)">×</button>
        </li>
      </ul>
      <p v-else class="py-6 text-center text-sm text-muted-foreground">试题篮为空，去检索页选题加入。</p>
    </section>
  </div>
</template>
