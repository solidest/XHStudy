<script setup lang="ts">
definePageMeta({ middleware: 'auth' })

const { data, error } = await useFetch('/api/me')

const tab = ref<'favorites' | 'mistakes' | 'answers' | 'reminders' | 'training'>('mistakes')

interface PersonalItem {
  questionId: string
  year?: number
  questionType?: string
  score?: number
  stem?: string
  wrongCount?: number
  scoreRate?: number
  nextReviewAt?: string
  primaryNode?: { code: string; name: string } | null
  reason?: { primary: string; secondary?: string; bonus?: string }
}

const favorites = ref<PersonalItem[]>([])
const mistakes = ref<PersonalItem[]>([])
const answers = ref<PersonalItem[]>([])
const reminders = ref<PersonalItem[]>([])
const training = ref<PersonalItem[]>([])

async function loadTab(t: string) {
  if (t === 'favorites' && !favorites.value.length) favorites.value = (await $fetch<{ items: PersonalItem[] }>('/api/me/favorites')).items
  if (t === 'mistakes' && !mistakes.value.length) mistakes.value = (await $fetch<{ items: PersonalItem[] }>('/api/me/mistakes')).items
  if (t === 'answers' && !answers.value.length) answers.value = (await $fetch<{ items: PersonalItem[] }>('/api/me/answers')).items
  if (t === 'reminders' && !reminders.value.length) reminders.value = (await $fetch<{ items: PersonalItem[] }>('/api/me/reminders')).items
  if (t === 'training' && !training.value.length) training.value = (await $fetch<{ items: PersonalItem[] }>('/api/me/training')).items
}
watch(tab, (t) => void loadTab(t))
onMounted(() => void loadTab(tab.value))

function currentList(): PersonalItem[] {
  return { favorites: favorites.value, mistakes: mistakes.value, answers: answers.value, reminders: reminders.value, training: training.value }[tab.value]
}

async function removeMistake(questionId: string) {
  await $fetch(`/api/me/mistakes/${questionId}`, { method: 'DELETE' })
  mistakes.value = mistakes.value.filter((m) => m.questionId !== questionId)
}
</script>

<template>
  <section class="space-y-6">
    <h1 data-testid="me-title" class="text-2xl font-bold">个人中心</h1>

    <p v-if="error" data-testid="me-error" class="text-sm text-destructive">
      加载失败（{{ error?.statusCode }}）
    </p>

    <div v-else-if="data" class="space-y-4">
      <div data-testid="me-profile" class="rounded-lg border p-4">
        <p data-testid="me-username" class="font-medium">{{ data.user.username }}</p>
        <p data-testid="me-nickname" class="text-sm text-muted-foreground">
          {{ data.user.nickname || '（未设置昵称）' }}
        </p>
        <p data-testid="me-roles" class="text-xs text-muted-foreground">
          角色：{{ data.user.roles.join('、') }}
        </p>
      </div>

      <dl data-testid="me-stats" class="grid grid-cols-3 gap-3 text-center">
        <div class="rounded-lg border p-3">
          <dt class="text-xs text-muted-foreground">收藏</dt>
          <dd data-testid="stat-favorites" class="text-lg font-semibold">{{ data.stats.favorites }}</dd>
        </div>
        <div class="rounded-lg border p-3">
          <dt class="text-xs text-muted-foreground">错题</dt>
          <dd data-testid="stat-mistakes" class="text-lg font-semibold">{{ data.stats.mistakes }}</dd>
        </div>
        <div class="rounded-lg border p-3">
          <dt class="text-xs text-muted-foreground">作答</dt>
          <dd data-testid="stat-answers" class="text-lg font-semibold">{{ data.stats.answers }}</dd>
        </div>
      </dl>

      <div class="flex gap-2 text-sm">
        <button
          v-for="t in (['mistakes', 'favorites', 'answers', 'reminders', 'training'] as const)"
          :key="t"
          :data-testid="`me-tab-${t}`"
          class="rounded px-3 py-1"
          :class="tab === t ? 'bg-primary text-primary-foreground' : 'bg-secondary'"
          @click="tab = t"
        >
          {{ { mistakes: '错题本', favorites: '收藏', answers: '作答记录', reminders: '复习提醒', training: '错题训练' }[t] }}
        </button>
      </div>

      <div data-testid="me-list" class="space-y-2">
        <p v-if="!currentList().length" data-testid="me-list-empty" class="text-sm text-muted-foreground">暂无数据</p>
        <div v-for="it in currentList()" :key="it.questionId" data-testid="me-list-item" class="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm">
          <div class="min-w-0">
            <NuxtLink :to="`/question/${it.questionId}`" class="font-mono text-xs text-primary hover:underline">{{ it.questionId }}</NuxtLink>
            <span v-if="it.primaryNode" class="ml-2 rounded bg-secondary px-1.5 py-0.5 text-xs">{{ it.primaryNode.code }}</span>
            <span v-if="it.wrongCount" class="ml-2 text-xs text-red-600">错 {{ it.wrongCount }} 次</span>
            <span v-if="it.scoreRate != null" class="ml-2 text-xs text-muted-foreground">得分率 {{ it.scoreRate }}</span>
            <p v-if="it.reason" class="text-xs text-primary">{{ it.reason.primary }}<span v-if="it.reason.bonus">；{{ it.reason.bonus }}</span></p>
            <p class="truncate text-muted-foreground">{{ it.stem }}</p>
          </div>
          <button v-if="tab === 'mistakes'" data-testid="me-remove-mistake" class="shrink-0 rounded border px-2 py-1 text-xs hover:bg-secondary" @click="removeMistake(it.questionId)">
            已掌握
          </button>
        </div>
      </div>
    </div>
  </section>
</template>
