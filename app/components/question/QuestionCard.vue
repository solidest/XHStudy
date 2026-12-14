<script setup lang="ts">
const props = defineProps<{
  question: {
    questionId: string
    year: number
    paperType: string
    mainQuestionNo: number | null
    subQuestionNo: string | null
    questionType: string
    score: number
    stem: string
    optionsJson: string | null
    answer: string | null
    analysis: string | null
    difficultyManual: string | null
    difficulty?: { level: '易' | '中' | '难' | null; source: 'system' | 'manual'; calcAt: string | null } | null
    regionScope: string | null
  }
  tags?: { nodeCode: string; role: string }[]
  figures?: { figureId: string; path: string; caption: string | null; width: number | null; height: number | null }[]
  highlight?: string
}>()

const figSrc = (path: string) => `/api/figures/${path.replace(/^storage\/figures\//, '')}`

const showAnswer = ref(false)
const showAnalysis = ref(false)

const basket = usePaperBasket()
function addToBasket() {
  basket.add({
    questionId: props.question.questionId,
    year: props.question.year,
    questionType: props.question.questionType,
    score: props.question.score,
    stem: props.question.stem,
  })
}

const options = computed<string[]>(() => {
  try {
    return JSON.parse(props.question.optionsJson ?? '[]') as string[]
  } catch {
    return []
  }
})

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  )
}

function h(text: string): string {
  // 高亮：先转义全文，再对转义后的命中词包 <mark>，避免 v-html 注入
  const escapedText = escapeHtml(text)
  const kw = props.highlight?.trim()
  if (!kw) return escapedText
  const escapedKw = escapeHtml(kw)
  const regexEscaped = escapedKw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return escapedText.replace(new RegExp(regexEscaped, 'g'), `<mark class="bg-yellow-200">${escapedKw}</mark>`)
}
</script>

<template>
  <article data-testid="question-card" class="rounded-lg border p-4 space-y-3">
    <div class="flex items-center justify-between text-xs text-muted-foreground">
      <span data-testid="qc-id" class="font-mono">{{ question.questionId }}</span>
      <div class="flex gap-2">
        <span>{{ question.paperType }}</span>
        <span>{{ question.questionType }}</span>
        <span>{{ question.score }} 分</span>
        <span v-if="question.difficulty?.level" data-testid="qc-difficulty" :title="question.difficulty.source === 'system' ? `系统计算（${question.difficulty.calcAt}）` : '人工初判'">
          难度{{ question.difficulty.level }}<span v-if="question.difficulty.source === 'system'" class="text-primary">·系统</span>
        </span>
        <span v-if="question.regionScope">{{ question.regionScope }}</span>
      </div>
    </div>

    <p data-testid="qc-stem" class="font-medium" v-html="h(question.stem)" />

    <ul v-if="options.length" class="space-y-1 pl-4 text-sm">
      <li v-for="(opt, i) in options" :key="i" v-html="h(opt)" />
    </ul>

    <div v-if="figures?.length" data-testid="qc-figures" class="flex flex-wrap gap-2">
      <img
        v-for="f in figures"
        :key="f.figureId"
        :src="figSrc(f.path)"
        :alt="f.caption ?? ''"
        loading="lazy"
        class="max-h-32 max-w-full rounded border"
      >
    </div>

    <div v-if="tags?.length" class="flex flex-wrap gap-1">
      <span
        v-for="t in tags"
        :key="t.nodeCode + t.role"
        data-testid="qc-tag"
        class="rounded-full px-2 py-0.5 text-xs"
        :class="t.role === 'primary' ? 'bg-primary/10 text-primary' : 'bg-secondary text-secondary-foreground'"
      >
        {{ t.nodeCode }}
      </span>
    </div>

    <div v-if="question.answer">
      <button
        data-testid="qc-toggle-answer"
        class="text-xs text-primary hover:underline"
        @click="showAnswer = !showAnswer"
      >
        {{ showAnswer ? '收起答案' : '查看答案' }}
      </button>
      <p v-if="showAnswer" data-testid="qc-answer" class="mt-1 whitespace-pre-line text-sm text-muted-foreground">
        {{ question.answer }}
      </p>
    </div>

    <div v-if="question.analysis">
      <button
        data-testid="qc-toggle-analysis"
        class="text-xs text-primary hover:underline"
        @click="showAnalysis = !showAnalysis"
      >
        {{ showAnalysis ? '收起解析' : '查看解析' }}
      </button>
      <p v-if="showAnalysis" data-testid="qc-analysis" class="mt-1 whitespace-pre-line text-sm text-muted-foreground" v-html="h(question.analysis)" />
    </div>

    <div class="flex items-center gap-3">
      <NuxtLink
        :to="`/question/${question.questionId}`"
        data-testid="qc-detail-link"
        class="text-xs text-primary hover:underline"
      >
        查看详情 →
      </NuxtLink>
      <button
        data-testid="qc-add-basket"
        class="text-xs text-muted-foreground hover:text-primary"
        @click="addToBasket"
      >
        + 加入试题篮
      </button>
    </div>
  </article>
</template>
