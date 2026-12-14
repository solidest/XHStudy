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
  highlight?: string
}>()
</script>

<template>
  <!-- 题组聚合单卡片：共用材料只显示一次 -->
  <article data-testid="question-group-card" class="rounded-lg border p-4 space-y-3">
    <p data-testid="group-material" class="text-sm text-muted-foreground">{{ material }}</p>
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
