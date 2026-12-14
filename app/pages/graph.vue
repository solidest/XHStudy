<script setup lang="ts">
interface NetNode {
  id: string
  name: string
  module: string
  size: number
  cluster: number
}
interface NetEdge {
  source: string
  target: string
  count: number
}

const level = ref(2)
const threshold = ref(2)
const moduleFilter = ref('')
const { can } = useRole()

// 支持从关联矩阵跳转带入筛选条件
const route = useRoute()
if (typeof route.query.level === 'string' && ['1', '2', '3', '4'].includes(route.query.level)) level.value = Number(route.query.level)
if (typeof route.query.threshold === 'string' && ['1', '2', '3'].includes(route.query.threshold)) threshold.value = Number(route.query.threshold)
if (typeof route.query.module === 'string' && ['1', '2', '3', '4', '5'].includes(route.query.module)) moduleFilter.value = route.query.module
const layout = ref<'force' | 'circular'>('force')
const colorBy = ref<'module' | 'cluster'>('module')
const focusNode = ref('')

const network = ref<{ nodes: NetNode[]; edges: NetEdge[] }>({ nodes: [], edges: [] })
const chartRef = ref<{
  getDataURL: (opts?: { pixelRatio?: number; backgroundColor?: string }) => string
  getEcharts: () => { getOption: () => { series?: Array<{ data?: Array<{ id?: string; x?: number; y?: number }> }> } } | undefined
}>()

// 切视图回写坐标：力导向布局拖拽/切换后保存节点坐标，防漂移
const preservedPoints = ref<Record<string, [number, number]>>({})

const MODULE_COLORS: Record<string, string> = {
  '1': '#0ea5e9', '2': '#f59e0b', '3': '#10b981', '4': '#8b5cf6', '5': '#ef4444',
}
const CLUSTER_PALETTE = ['#0ea5e9', '#f59e0b', '#10b981', '#8b5cf6', '#ef4444', '#ec4899', '#14b8a6', '#f97316', '#6366f1', '#84cc16']

async function loadNetwork() {
  network.value = await $fetch('/api/graph/network', {
    query: { level: level.value, threshold: threshold.value, ...(moduleFilter.value ? { module: moduleFilter.value } : {}) },
  })
  focusNode.value = ''
}

watch([level, threshold, moduleFilter], loadNetwork)
await loadNetwork()

function nodeColor(n: NetNode): string {
  if (colorBy.value === 'cluster') return CLUSTER_PALETTE[n.cluster % CLUSTER_PALETTE.length]!
  return MODULE_COLORS[n.module] ?? '#94a3b8'
}

// 环形布局：按模块分配弧度区间
function circularPositions(nodes: NetNode[]): Map<string, [number, number]> {
  const modules = [...new Set(nodes.map((n) => n.module))].sort()
  const radius = Math.max(180, nodes.length * 14)
  const pos = new Map<string, [number, number]>()
  for (let i = 0; i < modules.length; i++) {
    const modNodes = nodes.filter((n) => n.module === modules[i]!)
    const start = (i / modules.length) * 2 * Math.PI
    const end = ((i + 1) / modules.length) * 2 * Math.PI
    modNodes.forEach((n, j) => {
      const angle = start + (end - start) * ((j + 0.5) / modNodes.length)
      pos.set(n.id, [Math.cos(angle) * radius, Math.sin(angle) * radius])
    })
  }
  return pos
}

// 两跳聚焦：BFS 子图
function twoHopSubgraph(nodes: NetNode[], edges: NetEdge[], focus: string): { nodes: NetNode[]; edges: NetEdge[] } {
  const adj = new Map<string, string[]>()
  for (const e of edges) {
    adj.set(e.source, [...(adj.get(e.source) ?? []), e.target])
    adj.set(e.target, [...(adj.get(e.target) ?? []), e.source])
  }
  const dist = new Map<string, number>([[focus, 0]])
  const queue = [focus]
  while (queue.length) {
    const u = queue.shift()!
    const d = dist.get(u)!
    if (d >= 2) continue
    for (const v of adj.get(u) ?? []) {
      if (!dist.has(v)) {
        dist.set(v, d + 1)
        queue.push(v)
      }
    }
  }
  return {
    nodes: nodes.filter((n) => dist.has(n.id)),
    edges: edges.filter((e) => dist.has(e.source) && dist.has(e.target)),
  }
}

function buildGraphOption() {
  let { nodes, edges } = network.value
  if (focusNode.value) {
    ;({ nodes, edges } = twoHopSubgraph(nodes, edges, focusNode.value))
  }
  const maxSize = Math.max(...nodes.map((n) => n.size), 1)
  const maxCount = Math.max(...edges.map((e) => e.count), 1)

  const series: Record<string, unknown> = {
    type: 'graph',
    roam: true,
    draggable: true,
    label: { show: true, position: 'right', fontSize: 10, formatter: (p: { data: { id: string; name: string } }) => `${p.data.id} ${p.data.name}` },
    data: nodes.map((n) => ({
      id: n.id,
      name: n.name,
      value: n.size,
      symbolSize: 10 + (n.size / maxSize) * 30,
      itemStyle: { color: nodeColor(n) },
    })),
    links: edges.map((e) => ({ source: e.source, target: e.target, count: e.count, lineStyle: { width: 1 + (e.count / maxCount) * 4, opacity: 0.6 } })),
    emphasis: { focus: 'adjacency' },
  }

  if (layout.value === 'force') {
    series.layout = 'force'
    series.force = { layoutAnimation: false, repulsion: 260, edgeLength: 90, gravity: 0.08 }
    // 有保存坐标时固定节点，防漂移
    const fixed = Object.keys(preservedPoints.value).length > 0
    if (fixed) {
      series.data = (series.data as Array<{ id: string }>).map((d) => {
        const p = preservedPoints.value[d.id]
        return p ? { ...d, x: p[0], y: p[1], fixed: true } : d
      })
    }
  } else {
    series.layout = 'none'
    const pos = circularPositions(nodes)
    series.data = (series.data as { id: string }[]).map((d) => {
      const p = pos.get(d.id)
      return { ...d, x: p?.[0] ?? 0, y: p?.[1] ?? 0 }
    })
  }

  return {
    tooltip: { formatter: (p: { dataType?: string; data?: { id?: string; name?: string; value?: number; source?: string; target?: string; count?: number } }) => {
      if (p.dataType === 'edge') return `${p.data?.source} — ${p.data?.target}：共现 ${p.data?.count} 次`
      return `${p.data?.name}（命中 ${p.data?.value} 题）`
    } },
    series: [series],
  }
}

// 点击节点：下钻 + 两跳聚焦
const nodeDetail = ref<{ node: { nodeCode: string; name: string; level: number }; questions: { questionId: string; stem: string }[]; tutorial: unknown }>()
async function onNodeClick(params: unknown) {
  const code = (params as { data?: { id?: string } }).data?.id
  if (!code) return
  nodeDetail.value = await $fetch(`/api/graph/node/${code}`)
  focusNode.value = focusNode.value === code ? '' : code
}

// 回写力导向节点坐标，防漂移
function capturePositions() {
  const data = chartRef.value?.getEcharts()?.getOption()?.series?.[0]?.data
  if (!data) return
  const next: Record<string, [number, number]> = {}
  for (const d of data) {
    if (d.id && typeof d.x === 'number' && typeof d.y === 'number') next[d.id] = [d.x, d.y]
  }
  if (Object.keys(next).length) preservedPoints.value = next
}
function onChartMouseup() {
  if (layout.value === 'force') capturePositions()
}
watch(layout, (nv, ov) => {
  if (ov === 'force' && nv !== 'force') capturePositions()
})

function exportPng() {
  const url = chartRef.value?.getDataURL({ pixelRatio: 2, backgroundColor: '#fff' })
  if (url) {
    const a = document.createElement('a')
    a.href = url
    a.download = 'network.png'
    a.click()
  }
}
</script>

<template>
  <div class="space-y-4">
    <h1 data-testid="graph-title" class="text-2xl font-bold">知识关联网络</h1>

    <div class="flex flex-wrap items-center gap-2 text-sm">
      <select v-model="level" data-testid="graph-level" class="rounded border px-2 py-1">
        <option :value="1">模块</option>
        <option :value="2">二级主题</option>
        <option :value="3">三级专题</option>
        <option :value="4">四级知识点</option>
      </select>
      <select v-model="threshold" data-testid="graph-threshold" class="rounded border px-2 py-1">
        <option :value="1">共现 ≥1</option>
        <option :value="2">共现 ≥2</option>
        <option :value="3">共现 ≥3</option>
      </select>
      <select v-model="moduleFilter" data-testid="graph-module" class="rounded border px-2 py-1">
        <option value="">全部模块</option>
        <option value="1">模块 1</option>
        <option value="2">模块 2</option>
        <option value="3">模块 3</option>
        <option value="4">模块 4</option>
        <option value="5">模块 5</option>
      </select>
      <select v-model="layout" data-testid="graph-layout" class="rounded border px-2 py-1">
        <option value="force">力导向</option>
        <option value="circular">环形</option>
      </select>
      <select v-model="colorBy" data-testid="graph-color" class="rounded border px-2 py-1">
        <option value="module">按模块着色</option>
        <option value="cluster">按社区着色</option>
      </select>
      <button v-if="focusNode" data-testid="graph-focus-clear" class="rounded border px-2 py-1 hover:bg-secondary" @click="focusNode = ''">
        清除两跳聚焦
      </button>
      <button data-testid="graph-export-png" class="rounded border px-2 py-1 hover:bg-secondary" @click="exportPng">导出 PNG</button>
      <a v-if="can('analysis:export')" data-testid="graph-export-csv" class="rounded border px-2 py-1 hover:bg-secondary" :href="`/api/graph/network.csv?level=${level}&threshold=${threshold}${moduleFilter ? `&module=${moduleFilter}` : ''}`" download>导出边列表 CSV</a>
    </div>

    <div class="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_280px]">
      <div data-testid="graph-chart" class="rounded-lg border p-2">
        <ChartBase ref="chartRef" :option="buildGraphOption()" height="560px" @click="onNodeClick" @mouseup="onChartMouseup" />
      </div>

      <aside v-if="nodeDetail" data-testid="graph-node-detail" class="space-y-2 rounded-lg border p-3">
        <h3 class="text-sm font-semibold">{{ nodeDetail.node.nodeCode }} {{ nodeDetail.node.name }}</h3>
        <p class="text-xs text-muted-foreground">命中 {{ nodeDetail.questions.length }} 题</p>
        <ul class="max-h-80 space-y-1 overflow-auto text-sm">
          <li v-for="q in nodeDetail.questions" :key="q.questionId" class="truncate">
            <NuxtLink :to="`/question/${q.questionId}`" class="font-mono text-xs text-primary hover:underline">{{ q.questionId }}</NuxtLink>
            <span class="ml-1 text-xs">{{ q.stem }}</span>
          </li>
        </ul>
      </aside>
    </div>
  </div>
</template>
