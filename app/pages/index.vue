<script setup lang="ts">
definePageMeta({ name: 'search' })

interface FigureItem {
  figureId: string
  path: string
  caption: string | null
  width: number | null
  height: number | null
}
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
  figureType: string | null
  abilityLevel: string | null
  tags: { nodeCode: string; role: string }[]
  figures?: FigureItem[]
  group: { groupId: string; material: string | null; memberIds: string[]; figures?: FigureItem[] } | null
}

const filters = reactive({
  yearFrom: '',
  yearTo: '',
  paperType: '',
  questionType: '',
  difficulty: '',
  abilityLevel: '',
  scoreMin: '',
  scoreMax: '',
  pointCode: '',
  regionScope: '',
  figureType: '',
  questionNo: '',
  nodeCode: '',
  keyword: '',
})

const showMore = ref(false)
const data = ref<{ total: number; items: SearchItem[] }>({ total: 0, items: [] })
const pending = ref(false)

async function search() {
  pending.value = true
  try {
    const query: Record<string, string | number> = { limit: 200 }
    if (filters.yearFrom) query.yearFrom = Number(filters.yearFrom)
    if (filters.yearTo) query.yearTo = Number(filters.yearTo)
    if (filters.paperType) query.paperType = filters.paperType
    if (filters.questionType) query.questionType = filters.questionType
    if (filters.difficulty) query.difficulty = filters.difficulty
    if (filters.abilityLevel) query.abilityLevel = filters.abilityLevel
    if (filters.scoreMin) query.scoreMin = Number(filters.scoreMin)
    if (filters.scoreMax) query.scoreMax = Number(filters.scoreMax)
    if (filters.pointCode) query.pointCode = filters.pointCode
    if (filters.regionScope) query.regionScope = filters.regionScope
    if (filters.figureType) query.figureType = filters.figureType
    if (filters.questionNo) query.questionNo = filters.questionNo
    if (filters.nodeCode) query.nodeCode = filters.nodeCode
    if (filters.keyword) query.keyword = filters.keyword
    data.value = await $fetch('/api/questions', { query })
  } finally {
    pending.value = false
  }
}

const debouncedSearch = useDebounceFn(search, 300)

// 题组聚合：同组题归为一张卡片，共用材料/插图只显示一次
const groupedItems = computed(() => {
  const result: ({ kind: 'group'; material: string; figures: FigureItem[]; members: SearchItem[] } | { kind: 'single'; item: SearchItem })[] = []
  const groupIndex = new Map<string, number>()
  for (const item of data.value.items) {
    const g = item.group
    if (g && g.memberIds.length > 1) {
      if (groupIndex.has(g.groupId)) {
        ;(result[groupIndex.get(g.groupId)!] as { kind: 'group'; material: string; figures: FigureItem[]; members: SearchItem[] }).members.push(item)
      } else {
        groupIndex.set(g.groupId, result.length)
        result.push({ kind: 'group', material: g.material ?? '', figures: g.figures ?? [], members: [item] })
      }
    } else {
      result.push({ kind: 'single', item })
    }
  }
  return result
})

// 体系树 + 考点
const tree = ref<{ node_code: string; name: string; level: number; parent_code: string | null; count?: number }[]>([])
const examPoints = ref<{ point_code: string; name: string; parent_code: string | null }[]>([])
onMounted(async () => {
  try {
    tree.value = (await $fetch<{ nodes: typeof tree.value }>('/api/knowledge/tree', { query: { withCounts: '1' } })).nodes ?? []
  } catch { tree.value = [] }
  try {
    examPoints.value = (await $fetch<{ points: typeof examPoints.value }>('/api/exam-points/tree')).points.filter((p) => p.parent_code != null) ?? []
  } catch { examPoints.value = [] }
})

await search()

const years = Array.from({ length: 12 }, (_, i) => 2014 + i)
const types = ['单选', '简答', '论述', '作图'] as const
const difficulties = ['易', '中', '难'] as const
const abilities = ['识记', '理解', '应用', '评价'] as const
const regions = ['中国', '世界', '北京本地'] as const
const figureTypes = ['区域图', '等值线', '剖面', '统计图', '框图', '景观照片'] as const

function selectNode(code: string) {
  filters.nodeCode = filters.nodeCode === code ? '' : code
  search()
}

// 动态放宽建议：根据当前筛选给出具体提示
const emptyHint = computed(() => {
  const hints: string[] = []
  if (filters.nodeCode) hints.push('该节点命中题较少，可放宽年份区间或卷型')
  if (filters.yearFrom || filters.yearTo) hints.push('可扩大年份区间（2014—2025）')
  if (filters.difficulty || filters.abilityLevel) hints.push('可放宽难度/能力层级')
  if (filters.questionType) hints.push('可放宽题型限制')
  if (filters.keyword) hints.push('可缩短或更换关键词')
  if (filters.scoreMin || filters.scoreMax) hints.push('可放宽分值区间')
  if (hints.length) return hints.join('；') + '。'
  return '试试放宽年份/卷型/难度等条件。'
})

function resetFilters() {
  Object.assign(filters, {
    yearFrom: '', yearTo: '', paperType: '', questionType: '', difficulty: '', abilityLevel: '',
    scoreMin: '', scoreMax: '', pointCode: '', regionScope: '', figureType: '', questionNo: '', nodeCode: '', keyword: '',
  })
}
</script>

<template>
  <div class="grid grid-cols-1 gap-6 lg:grid-cols-[280px_1fr]">
    <aside class="space-y-4">
      <div data-testid="filter-panel" class="space-y-2 rounded-lg border p-3">
        <h2 class="text-sm font-semibold">筛选</h2>
        <div class="grid grid-cols-2 gap-2">
          <select v-model="filters.yearFrom" data-testid="filter-year-from" aria-label="年份起" class="rounded border px-2 py-1 text-sm" @change="search">
            <option value="">年份起</option>
            <option v-for="y in years" :key="y" :value="y">{{ y }}</option>
          </select>
          <select v-model="filters.yearTo" data-testid="filter-year-to" aria-label="年份止" class="rounded border px-2 py-1 text-sm" @change="search">
            <option value="">年份止</option>
            <option v-for="y in years" :key="y" :value="y">{{ y }}</option>
          </select>
          <select v-model="filters.paperType" data-testid="filter-paper-type" aria-label="卷型" class="rounded border px-2 py-1 text-sm" @change="search">
            <option value="">全部卷型</option>
            <option value="文综">文综</option>
            <option value="等级考">等级考</option>
          </select>
          <select v-model="filters.questionType" data-testid="filter-type" aria-label="题型" class="rounded border px-2 py-1 text-sm" @change="search">
            <option value="">全部题型</option>
            <option v-for="t in types" :key="t" :value="t">{{ t }}</option>
          </select>
          <select v-model="filters.difficulty" data-testid="filter-difficulty" aria-label="难度" class="rounded border px-2 py-1 text-sm" @change="search">
            <option value="">全部难度</option>
            <option v-for="d in difficulties" :key="d" :value="d">{{ d }}</option>
          </select>
          <input v-model="filters.questionNo" data-testid="filter-question-no" placeholder="题号（如 16(3)）" class="rounded border px-2 py-1 text-sm" @change="search" >
        </div>

        <button data-testid="filter-more-toggle" class="text-xs text-primary hover:underline" @click="showMore = !showMore">
          {{ showMore ? '收起更多筛选' : '更多筛选' }}
        </button>

        <div v-if="showMore" class="grid grid-cols-2 gap-2">
          <select v-model="filters.abilityLevel" data-testid="filter-ability" aria-label="能力层级" class="rounded border px-2 py-1 text-sm" @change="search">
            <option value="">全部能力</option>
            <option v-for="a in abilities" :key="a" :value="a">{{ a }}</option>
          </select>
          <select v-model="filters.regionScope" data-testid="filter-region" aria-label="区域" class="rounded border px-2 py-1 text-sm" @change="search">
            <option value="">全部区域</option>
            <option v-for="r in regions" :key="r" :value="r">{{ r }}</option>
          </select>
          <select v-model="filters.figureType" data-testid="filter-figure" aria-label="图像类型" class="rounded border px-2 py-1 text-sm" @change="search">
            <option value="">全部图像</option>
            <option v-for="ft in figureTypes" :key="ft" :value="ft">{{ ft }}</option>
          </select>
          <select v-model="filters.pointCode" data-testid="filter-point" aria-label="考点" class="rounded border px-2 py-1 text-sm" @change="search">
            <option value="">全部考点</option>
            <option v-for="p in examPoints" :key="p.point_code" :value="p.point_code">{{ p.name }}</option>
          </select>
          <div class="flex items-center gap-1">
            <input v-model="filters.scoreMin" data-testid="filter-score-min" type="number" placeholder="分值≥" class="w-full rounded border px-2 py-1 text-sm" @change="search" >
          </div>
          <div class="flex items-center gap-1">
            <input v-model="filters.scoreMax" data-testid="filter-score-max" type="number" placeholder="分值≤" class="w-full rounded border px-2 py-1 text-sm" @change="search" >
          </div>
        </div>

        <button
          v-if="Object.values(filters).some(Boolean)"
          data-testid="filter-reset"
          class="text-xs text-muted-foreground hover:underline"
          @click="resetFilters(); search()"
        >
          清空筛选
        </button>
      </div>

      <div class="rounded-lg border p-3">
        <h2 class="mb-2 text-sm font-semibold">知识体系</h2>
        <KnowledgeTree :nodes="tree" :selected="filters.nodeCode" @select="selectNode" />
      </div>
    </aside>

    <section class="space-y-4">
      <div class="space-y-2">
        <input
          v-model="filters.keyword"
          data-testid="search-input"
          type="search"
          placeholder="全文关键词（题干/选项/解析）"
          class="w-full rounded border px-3 py-2 text-sm"
          @input="debouncedSearch"
        >
        <p data-testid="search-count" class="text-sm text-muted-foreground">
          {{ pending ? '检索中…' : `命中 ${data.total} 题` }}
        </p>
      </div>

      <div v-if="groupedItems.length" class="space-y-3">
        <template v-for="(g, i) in groupedItems" :key="i">
          <QuestionGroupCard
            v-if="g.kind === 'group'"
            :material="(g as { material: string }).material"
            :members="(g as { members: SearchItem[] }).members"
            :figures="(g as { figures: FigureItem[] }).figures"
            :highlight="filters.keyword"
          />
          <QuestionCard
            v-else
            :question="(g as { item: SearchItem }).item"
            :tags="(g as { item: SearchItem }).item.tags"
            :figures="(g as { item: SearchItem }).item.figures"
            :highlight="filters.keyword"
          />
        </template>
      </div>
      <p v-else-if="!pending" data-testid="search-empty" class="py-10 text-center text-sm text-muted-foreground">
        无匹配结果：{{ emptyHint }}
      </p>
    </section>
  </div>
</template>
