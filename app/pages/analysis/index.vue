<script setup lang="ts">

interface HeatmapCell {
  row: string
  rowCode?: string
  col: string
  value: number
}

const tab = ref<'heatmap' | 'matrix' | 'coverage' | 'trend'>('heatmap')
const heatmapType = ref('theme-year')
const metric = ref<'score' | 'count' | 'ratio'>('score')
const level = ref(2)
const colorScheme = ref<'single' | 'dual' | 'diverging'>('dual')
const heatmapChartRef = ref<{ getDataURL: (opts?: { pixelRatio?: number; backgroundColor?: string }) => string | undefined }>()

const COLOR_SCHEMES = {
  single: ['#e0f2fe', '#0369a1'],
  dual: ['#e0f2fe', '#0284c7', '#1e3a8a'],
  diverging: ['#ef4444', '#f8fafc', '#0284c7'],
}

function exportHeatmapPng() {
  const url = heatmapChartRef.value?.getDataURL({ pixelRatio: 2, backgroundColor: '#fff' })
  if (url) {
    const a = document.createElement('a')
    a.href = url
    a.download = 'heatmap.png'
    a.click()
  }
}

const heatmapCells = ref<HeatmapCell[]>([])
const matrix = ref<{ nodes: string[]; cells: { source: string; target: string; count: number }[] }>({ nodes: [], cells: [] })
const coverage = ref<{ hitCount: number; zeroHitCount: number; untaggedCount: number; tutorialCount: number; tutorialMissingCount: number; zeroHit: { nodeCode: string; name: string }[]; untagged: string[]; hot: { code: string; name: string; count: number }[]; cold: { code: string; name: string; count: number }[] }>()
const trend = ref<{
  moduleRatio: { module: string; year: number; ratio: number }[]
  openQuestions: { year: number; count: number }[]
  typeRatio: { type: string; year: number; ratio: number }[]
  difficultyRatio: { difficulty: string; year: number; ratio: number }[]
}>()

const heatmapTypes = [
  { value: 'node-year', label: '体系节点×年份' },
  { value: 'theme-year', label: '二级主题×年份' },
  { value: 'point-year', label: '考点×年份' },
  { value: 'point-type', label: '考点×题型' },
  { value: 'figure-year', label: '图像类型×年份' },
  { value: 'module-weight', label: '模块×分值权重' },
]

async function loadHeatmap() {
  heatmapCells.value = (await $fetch(`/api/stats/heatmap/${heatmapType.value}`, {
    query: { metric: metric.value, level: level.value },
  })).cells
}

async function loadMatrix() {
  matrix.value = await $fetch('/api/stats/matrix', { query: { threshold: 2 } })
}

async function loadCoverage() {
  coverage.value = await $fetch('/api/stats/coverage')
}

async function loadTrend() {
  trend.value = await $fetch('/api/stats/trend')
}

watch([heatmapType, metric, level], loadHeatmap)
await Promise.all([loadHeatmap(), loadMatrix(), loadCoverage(), loadTrend()])

function buildHeatmapOption(cells: HeatmapCell[]) {
  const cols = [...new Set(cells.map((c) => c.col))].sort()
  const rows = [...new Set(cells.map((c) => c.row))]
  const max = Math.max(...cells.map((c) => c.value), 1)
  const data = cells.map((c) => [cols.indexOf(c.col), rows.indexOf(c.row), c.value])
  return {
    tooltip: { position: 'top' },
    grid: { left: 180, right: 20, top: 20, bottom: 40 },
    xAxis: { type: 'category', data: cols, splitArea: { show: true } },
    yAxis: { type: 'category', data: rows, splitArea: { show: true } },
    visualMap: { min: 0, max, calculable: true, orient: 'vertical', left: 'right', top: 'center', inRange: { color: COLOR_SCHEMES[colorScheme.value] } },
    series: [{ type: 'heatmap', data, label: { show: false } }],
  }
}

function buildMatrixOption() {
  const nodes = matrix.value.nodes
  const map = new Map(nodes.map((n, i) => [n, i]))
  const max = Math.max(...matrix.value.cells.map((c) => c.count), 1)
  const data = matrix.value.cells.map((c) => [map.get(c.source)!, map.get(c.target)!, c.count])
  return {
    tooltip: { position: 'top' },
    grid: { left: 120, right: 20, top: 20, bottom: 40 },
    xAxis: { type: 'category', data: nodes },
    yAxis: { type: 'category', data: nodes },
    visualMap: { min: 0, max, calculable: true, orient: 'vertical', left: 'right', top: 'center' },
    series: [{ type: 'heatmap', data, label: { show: false } }],
  }
}

function buildTrendOption() {
  const years = [...new Set(trend.value?.moduleRatio.map((r) => r.year) ?? [])].sort()
  const modules = ['1', '2', '3', '4', '5']
  const series = modules.map((m) => ({
    name: `模块${m}`,
    type: 'line',
    data: years.map((y) => trend.value?.moduleRatio.find((r) => r.module === m && r.year === y)?.ratio ?? 0),
  }))
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: modules.map((m) => `模块${m}`) },
    xAxis: { type: 'category', data: years },
    yAxis: { type: 'value', name: '分值占比' },
    series,
  }
}

// 通用分组占比趋势折线
function buildGroupedRatioOption<T extends { year: number; ratio: number }>(
  rows: T[] | undefined,
  groupKey: (r: T) => string,
  labels: string[],
  label: (g: string) => string,
  yName: string,
) {
  const years = [...new Set(rows?.map((r) => r.year) ?? [])].sort()
  const series = labels.map((g) => ({
    name: label(g),
    type: 'line' as const,
    data: years.map((y) => rows?.find((r) => groupKey(r) === g && r.year === y)?.ratio ?? 0),
  }))
  return {
    tooltip: { trigger: 'axis' as const },
    legend: { data: labels.map(label) },
    xAxis: { type: 'category' as const, data: years },
    yAxis: { type: 'value' as const, name: yName },
    series,
  }
}

// 单元格下钻
const drillQuestions = ref<{ questionId: string; year: number; questionType: string; stem: string }[]>([])
const drillTitle = ref('')
async function onHeatmapClick(params: unknown) {
  const d = (params as { data?: number[] }).data
  if (!d) return
  const cols = [...new Set(heatmapCells.value.map((c) => c.col))].sort()
  const rows = [...new Set(heatmapCells.value.map((c) => c.row))]
  const col = cols[d[0]!]!
  const row = rows[d[1]!]!
  const cell = heatmapCells.value.find((c) => c.row === row && c.col === col)
  if (!cell) return
  const query: Record<string, string | number> = { limit: 50 }
  // 根据热力图类型构造下钻条件
  if (heatmapType.value === 'point-year') {
    if (cell.rowCode) query.pointCode = cell.rowCode
    query.year = Number(col)
  } else if (heatmapType.value === 'point-type') {
    if (cell.rowCode) query.pointCode = cell.rowCode
    query.questionType = col
  } else if (heatmapType.value === 'figure-year') {
    query.figureType = cell.rowCode ?? col
    query.year = Number(col)
  } else {
    if (cell.rowCode) query.nodeCode = cell.rowCode
    query.year = Number(col)
  }
  const res = await $fetch<{ items: typeof drillQuestions.value; total: number }>('/api/questions', { query })
  drillQuestions.value = res.items
  drillTitle.value = `${cell.row} × ${col}（${res.total} 题）`
}
</script>

<template>
  <div class="space-y-4">
    <h1 data-testid="analysis-title" class="text-2xl font-bold">高级分析</h1>

    <div class="flex gap-2 text-sm">
      <button
        v-for="t in (['heatmap', 'matrix', 'coverage', 'trend'] as const)"
        :key="t"
        :data-testid="`analysis-tab-${t}`"
        class="rounded px-3 py-1"
        :class="tab === t ? 'bg-primary text-primary-foreground' : 'bg-secondary'"
        @click="tab = t"
      >
        {{ { heatmap: '热力图', matrix: '关联矩阵', coverage: '覆盖度', trend: '趋势' }[t] }}
      </button>
    </div>

    <!-- 热力图 -->
    <section v-if="tab === 'heatmap'" class="space-y-3">
      <div class="flex flex-wrap items-center gap-2 text-sm">
        <select v-model="heatmapType" data-testid="heatmap-type" aria-label="热力图类型" class="rounded border px-2 py-1">
          <option v-for="t in heatmapTypes" :key="t.value" :value="t.value">{{ t.label }}</option>
        </select>
        <select v-model="metric" data-testid="heatmap-metric" aria-label="统计口径" class="rounded border px-2 py-1">
          <option value="score">分值</option>
          <option value="count">题数</option>
          <option value="ratio">占比</option>
        </select>
        <select v-model="level" data-testid="heatmap-level" aria-label="层级" class="rounded border px-2 py-1">
          <option :value="1">模块</option>
          <option :value="2">主题</option>
          <option :value="3">专题</option>
          <option :value="4">知识点</option>
        </select>
        <select v-model="colorScheme" data-testid="heatmap-color" aria-label="色阶" class="rounded border px-2 py-1">
          <option value="single">单色</option>
          <option value="dual">双色</option>
          <option value="diverging">发散</option>
        </select>
        <button data-testid="heatmap-export" class="rounded border px-2 py-1 hover:bg-secondary" @click="exportHeatmapPng">导出 PNG</button>
      </div>
      <div data-testid="heatmap-chart" class="rounded-lg border p-2">
        <ChartBase ref="heatmapChartRef" :option="buildHeatmapOption(heatmapCells)" height="420px" @click="onHeatmapClick" />
      </div>
      <div v-if="drillQuestions.length" data-testid="heatmap-drill" class="rounded-lg border p-3">
        <h3 class="mb-2 text-sm font-semibold">下钻：{{ drillTitle }}</h3>
        <ul class="space-y-1 text-sm">
          <li v-for="q in drillQuestions" :key="q.questionId" class="flex gap-2">
            <span class="font-mono text-xs">{{ q.questionId }}</span>
            <span class="truncate">{{ q.stem }}</span>
          </li>
        </ul>
      </div>
    </section>

    <!-- 关联矩阵 -->
    <section v-else-if="tab === 'matrix'" class="space-y-3">
      <div class="flex items-center justify-between">
        <p class="text-xs text-muted-foreground">共现频次（同题组两节点同现计 1 次，默认阈值 ≥2）</p>
        <NuxtLink data-testid="matrix-goto-graph" to="/graph?level=2&threshold=2" class="rounded border px-2 py-1 text-xs hover:bg-secondary">
          跳转网络图
        </NuxtLink>
      </div>
      <div data-testid="matrix-chart" class="rounded-lg border p-2">
        <ChartBase :option="buildMatrixOption()" height="500px" />
      </div>
    </section>

    <!-- 覆盖度 -->
    <section v-else-if="tab === 'coverage'" class="space-y-3">
      <div data-testid="coverage-summary" class="grid grid-cols-3 gap-3 text-center">
        <div class="rounded-lg border p-3">
          <p class="text-xs text-muted-foreground">命中节点</p>
          <p class="text-lg font-semibold">{{ coverage?.hitCount }}</p>
        </div>
        <div class="rounded-lg border p-3">
          <p class="text-xs text-muted-foreground">零命中节点</p>
          <p class="text-lg font-semibold">{{ coverage?.zeroHitCount }}</p>
        </div>
        <div class="rounded-lg border p-3">
          <p class="text-xs text-muted-foreground">未打标题目</p>
          <p class="text-lg font-semibold">{{ coverage?.untaggedCount }}</p>
        </div>
        <div class="rounded-lg border p-3">
          <p class="text-xs text-muted-foreground">教程已绑定</p>
          <p data-testid="coverage-tutorial-count" class="text-lg font-semibold">{{ coverage?.tutorialCount }}</p>
        </div>
        <div class="rounded-lg border p-3">
          <p class="text-xs text-muted-foreground">教程待补</p>
          <p data-testid="coverage-tutorial-missing" class="text-lg font-semibold">{{ coverage?.tutorialMissingCount }}</p>
        </div>
      </div>
      <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div data-testid="coverage-hot" class="rounded-lg border p-3">
          <h3 class="mb-2 text-sm font-semibold">热节点榜</h3>
          <ol class="space-y-1 text-sm">
            <li v-for="h in coverage?.hot" :key="h.code" class="flex justify-between">
              <span>{{ h.name }}</span>
              <span class="text-muted-foreground">{{ h.count }}</span>
            </li>
          </ol>
        </div>
        <div data-testid="coverage-zero" class="rounded-lg border p-3">
          <h3 class="mb-2 text-sm font-semibold">零命中节点（真实命题长尾）</h3>
          <ul class="max-h-60 space-y-1 overflow-auto text-sm">
            <li v-for="z in coverage?.zeroHit" :key="z.nodeCode" class="text-muted-foreground">{{ z.nodeCode }} {{ z.name }}</li>
          </ul>
        </div>
      </div>
    </section>

    <!-- 趋势 -->
    <section v-else-if="tab === 'trend'" class="space-y-3">
      <div data-testid="trend-chart" class="rounded-lg border p-2">
        <ChartBase :option="buildTrendOption()" height="360px" />
      </div>
      <div data-testid="trend-open" class="rounded-lg border p-3">
        <h3 class="mb-2 text-sm font-semibold">开放题数量（按年）</h3>
        <p class="text-sm">
          <span v-for="o in trend?.openQuestions" :key="o.year" class="mr-3">{{ o.year }}：{{ o.count }} 题</span>
        </p>
      </div>
      <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div data-testid="trend-type" class="rounded-lg border p-2">
          <h3 class="mb-2 text-sm font-semibold">题型占比趋势</h3>
          <ChartBase :option="buildGroupedRatioOption(trend?.typeRatio, (r) => r.type, ['单选', '填空', '简答', '论述', '作图'], (g) => g, '题数占比')" height="300px" />
        </div>
        <div data-testid="trend-difficulty" class="rounded-lg border p-2">
          <h3 class="mb-2 text-sm font-semibold">难度占比趋势</h3>
          <ChartBase :option="buildGroupedRatioOption(trend?.difficultyRatio, (r) => r.difficulty, ['易', '中', '难'], (g) => g, '题数占比')" height="300px" />
        </div>
      </div>
    </section>
  </div>
</template>
