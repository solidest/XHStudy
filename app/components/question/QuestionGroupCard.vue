<script setup lang="ts">
interface SearchItem {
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
  regionScope: string | null
  tags: { nodeCode: string; role: string }[]
}

defineProps<{
  material: string
  members: SearchItem[]
  figures?: { figureId: string; path: string; caption: string | null; width: number | null; height: number | null }[]
  highlight?: string
}>()

const figSrc = (path: string) => `/api/figures/${path.replace(/^storage\/figures\//, '')}`
</script>

<template>
  <!-- 题组聚合单卡片：共用材料只显示一次 -->
  <article data-testid="question-group-card" class="rounded-lg border p-4 space-y-3">
    <p data-testid="group-material" class="text-sm text-muted-foreground">{{ material }}</p>
    <div v-if="figures?.length" data-testid="group-figures" class="flex flex-wrap gap-2">
      <img
        v-for="f in figures"
        :key="f.figureId"
        :src="figSrc(f.path)"
        :alt="f.caption ?? ''"
        loading="lazy"
        class="max-h-32 max-w-full rounded border"
      >
    </div>
    <div class="space-y-2 pl-2">
      <QuestionCard
        v-for="m in members"
        :key="m.questionId"
        :question="m"
        :tags="m.tags"
        :highlight="highlight"
      />
    </div>
  </article>
</template>
