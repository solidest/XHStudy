<script setup lang="ts">
interface Figure {
  figureId: string
  path: string
  caption: string | null
  width: number | null
  height: number | null
}
interface Tag {
  nodeCode: string
  role: string
  scope: string | null
}
interface Point {
  pointCode: string
  name: string
}
interface DetailResponse {
  question: {
    questionId: string
    paperType: string
    questionType: string
    score: number
    stem: string
    optionsJson: string | null
    answer: string | null
    analysis: string | null
    figureMissing: number
  }
  difficulty: { level: '易' | '中' | '难' | null; source: 'system' | 'manual'; calcAt: string | null; system: number | null } | null
  tags: Tag[]
  figures: Figure[]
  points: Point[]
  group: { groupId: string; material: string | null; memberIds: string[] } | null
  primaryNode: { nodeCode: string; name: string; description: string | null; level: number } | null
  tutorial: { tutorialId: string; title: string | null; content: string | null } | null
}

const route = useRoute()
const id = computed(() => route.params.id as string)

const { data, error } = await useFetch<DetailResponse>(`/api/questions/${id.value}`, {
  key: `question-${id.value}`,
})

const showAnswer = ref(false)

// 个人交互（登录学生）：收藏 / 错题本 / 作答
const { isLoggedIn } = useRole()
const favorited = ref(false)
const inMistakes = ref(false)
const answered = ref(false)
const personalBusy = ref(false)

async function loadPersonalStatus() {
  if (!isLoggedIn.value) return
  try {
    const s = await $fetch<{ favorited: boolean; inMistakes: boolean; answered: boolean }>(`/api/me/status/${id.value}`)
    favorited.value = s.favorited
    inMistakes.value = s.inMistakes
    answered.value = s.answered
  } catch { /* 未登录或接口异常时静默 */ }
}
watchEffect(() => { void loadPersonalStatus() })

async function toggleFavorite() {
  personalBusy.value = true
  try {
    const r = await $fetch<{ favorited: boolean }>('/api/me/favorites', { method: 'POST', body: { questionId: id.value } })
    favorited.value = r.favorited
  } finally {
    personalBusy.value = false
  }
}

async function toggleMistake() {
  personalBusy.value = true
  try {
    if (inMistakes.value) {
      await $fetch(`/api/me/mistakes/${id.value}`, { method: 'DELETE' })
      inMistakes.value = false
    } else {
      await $fetch('/api/me/mistakes', { method: 'POST', body: { questionId: id.value } })
      inMistakes.value = true
    }
  } finally {
    personalBusy.value = false
  }
}

/** 作答提交：答对 scoreRate=1；答错 scoreRate=0 并自动记入错题本 */
async function submitAnswer(correct: boolean) {
  personalBusy.value = true
  try {
    await $fetch('/api/me/answers', { method: 'POST', body: { questionId: id.value, respondedAnswer: correct ? '正确' : '错误', scoreRate: correct ? 1 : 0 } })
    answered.value = true
    if (!correct) {
      await $fetch('/api/me/mistakes', { method: 'POST', body: { questionId: id.value } })
      inMistakes.value = true
    }
  } finally {
    personalBusy.value = false
  }
}

const options = computed<string[]>(() => {
  try {
    return JSON.parse(data.value?.question.optionsJson ?? '[]') as string[]
  } catch {
    return []
  }
})

const primaryTags = computed(() => data.value?.tags.filter((t) => t.role === 'primary') ?? [])
const secondaryTags = computed(() => data.value?.tags.filter((t) => t.role === 'secondary') ?? [])
const groupMembers = computed(() => data.value?.group?.memberIds ?? [])
</script>

<template>
  <div class="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_260px]">
    <div class="space-y-4">
      <p v-if="error" data-testid="detail-error" class="text-sm text-destructive">加载失败（{{ error?.statusCode }}）</p>

      <template v-if="data">
        <article data-testid="detail-card" class="rounded-lg border p-4 space-y-4">
          <header class="flex items-center justify-between text-xs text-muted-foreground">
            <span data-testid="detail-id" class="font-mono">{{ data.question.questionId }}</span>
            <div class="flex gap-2">
              <span>{{ data.question.paperType }}</span>
              <span>{{ data.question.questionType }}</span>
              <span>{{ data.question.score }} 分</span>
              <span v-if="data.difficulty?.level" data-testid="detail-difficulty" :title="data.difficulty.source === 'system' ? `系统计算（${data.difficulty.calcAt}）` : '人工初判'">
                难度 {{ data.difficulty.level }}<span v-if="data.difficulty.source === 'system'" class="text-primary">·系统</span>
              </span>
              <span v-if="data.question.figureMissing">图缺</span>
            </div>
          </header>

          <div v-if="data.group?.material" data-testid="detail-material" class="rounded bg-secondary/50 p-2 text-sm">
            <span class="text-muted-foreground">材料：</span>{{ data.group.material }}
          </div>

          <p data-testid="detail-stem" class="font-medium">{{ data.question.stem }}</p>

          <ul v-if="options.length" class="space-y-1 pl-4 text-sm">
            <li v-for="(opt, i) in options" :key="i">{{ opt }}</li>
          </ul>

          <div v-if="data.figures.length" data-testid="detail-figures" class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FigureViewer v-for="f in data.figures" :key="f.figureId" :figure="f" />
          </div>

          <div v-if="data.question.answer" class="space-y-2">
            <button data-testid="detail-toggle-answer" class="text-xs text-primary hover:underline" @click="showAnswer = !showAnswer">
              {{ showAnswer ? '收起答案' : '查看答案' }}
            </button>
            <p v-if="showAnswer" data-testid="detail-answer" class="whitespace-pre-line text-sm text-muted-foreground">
              {{ data.question.answer }}
            </p>
          </div>

          <div v-if="data.question.analysis" class="space-y-1">
            <h3 class="text-sm font-semibold">解析</h3>
            <p data-testid="detail-analysis" class="whitespace-pre-line text-sm">{{ data.question.analysis }}</p>
          </div>

          <div v-if="isLoggedIn" data-testid="detail-personal" class="flex flex-wrap items-center gap-2 border-t pt-3 text-sm">
            <button
              data-testid="detail-favorite"
              class="rounded border px-3 py-1 hover:bg-secondary"
              :class="favorited ? 'bg-primary/10 text-primary' : ''"
              :disabled="personalBusy"
              @click="toggleFavorite"
            >
              {{ favorited ? '已收藏' : '收藏' }}
            </button>
            <button
              data-testid="detail-mistake"
              class="rounded border px-3 py-1 hover:bg-secondary"
              :class="inMistakes ? 'bg-primary/10 text-primary' : ''"
              :disabled="personalBusy"
              @click="toggleMistake"
            >
              {{ inMistakes ? '已在错题本' : '加入错题本' }}
            </button>
            <span class="mx-1 text-xs text-muted-foreground">作答：</span>
            <button data-testid="detail-answer-right" class="rounded border px-3 py-1 text-green-700 hover:bg-secondary" :disabled="personalBusy" @click="submitAnswer(true)">
              答对
            </button>
            <button data-testid="detail-answer-wrong" class="rounded border px-3 py-1 text-red-700 hover:bg-secondary" :disabled="personalBusy" @click="submitAnswer(false)">
              答错
            </button>
            <span v-if="answered" data-testid="detail-answered" class="text-xs text-muted-foreground">已作答</span>
          </div>

          <div class="space-y-1 text-sm">
            <div v-if="primaryTags.length" data-testid="detail-primary-tags">
              <span class="text-muted-foreground">主标签：</span>
              <span v-for="t in primaryTags" :key="t.nodeCode" class="mr-2 rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">{{ t.nodeCode }}</span>
            </div>
            <div v-if="secondaryTags.length">
              <span class="text-muted-foreground">次标签：</span>
              <span v-for="t in secondaryTags" :key="t.nodeCode" class="mr-2 rounded-full bg-secondary px-2 py-0.5 text-xs">{{ t.nodeCode }}</span>
            </div>
          </div>

          <div v-if="data.points.length" class="text-sm">
            <span class="text-muted-foreground">考点：</span>
            <span v-for="p in data.points" :key="p.pointCode" class="mr-2 text-xs">{{ p.name }}</span>
          </div>
        </article>

        <div v-if="groupMembers.length > 1" data-testid="detail-group" class="rounded-lg border p-4">
          <h3 class="mb-2 text-sm font-semibold">本组题目（{{ data.group?.material?.slice(0, 30) }}…）</h3>
          <div class="flex flex-wrap gap-2">
            <NuxtLink
              v-for="m in groupMembers"
              :key="m"
              :to="`/question/${m}`"
              :data-testid="`group-member-${m}`"
              class="rounded border px-2 py-1 text-xs hover:bg-secondary"
              :class="m === id ? 'bg-primary/10 text-primary' : ''"
            >
              {{ m }}
            </NuxtLink>
          </div>
        </div>
      </template>
    </div>

    <!-- 教程侧栏：体系节点说明 + 教程摘要 + 跳转 -->
    <aside v-if="data?.primaryNode" data-testid="detail-sidebar" class="space-y-3 lg:border-l lg:pl-4">
      <div class="rounded-lg border p-3">
        <h3 class="mb-1 text-sm font-semibold">关联知识点</h3>
        <p class="text-xs text-muted-foreground">{{ data.primaryNode.nodeCode }} {{ data.primaryNode.name }}</p>
        <p v-if="data.primaryNode.description" class="mt-1 text-xs">{{ data.primaryNode.description }}</p>
      </div>
      <div class="rounded-lg border p-3">
        <h3 class="mb-1 text-sm font-semibold">教程</h3>
        <template v-if="data.tutorial">
          <p class="text-xs">{{ data.tutorial.title || '教程要点' }}</p>
          <NuxtLink :to="`/tutorial/${data.primaryNode.nodeCode}`" class="text-xs text-primary hover:underline">查看完整教程 →</NuxtLink>
        </template>
        <p v-else class="text-xs text-muted-foreground">该节点教程待补</p>
      </div>
    </aside>
  </div>
</template>
