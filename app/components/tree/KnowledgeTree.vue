<script setup lang="ts">
interface TreeNode {
  node_code: string
  name: string
  level: number
  parent_code: string | null
  count?: number
}

const props = defineProps<{
  nodes: TreeNode[]
  selected?: string
}>()

const emit = defineEmits<{ select: [code: string] }>()

// 默认展开一级模块（props.nodes 异步加载，需在数据就绪后初始化）
const expanded = ref<Set<string>>(new Set())
watch(
  () => props.nodes,
  (nodes) => {
    if (nodes.length && expanded.value.size === 0) {
      expanded.value = new Set(nodes.filter((n) => n.level === 1).map((n) => n.node_code))
    }
  },
  { immediate: true },
)

const childrenMap = computed(() => {
  const m = new Map<string | null, TreeNode[]>()
  for (const n of props.nodes) {
    const k = n.parent_code
    if (!m.has(k)) m.set(k, [])
    m.get(k)!.push(n)
  }
  return m
})

// 扁平可见节点（按祖先展开状态）；从根节点的子级（一级模块）开始
const visible = computed(() => {
  const result: TreeNode[] = []
  const walk = (code: string | null) => {
    for (const c of childrenMap.value.get(code) ?? []) {
      result.push(c)
      if (expanded.value.has(c.node_code)) walk(c.node_code)
    }
  }
  walk('root')
  return result
})

function hasChildren(code: string): boolean {
  return (childrenMap.value.get(code)?.length ?? 0) > 0
}

function toggle(code: string) {
  const next = new Set(expanded.value)
  if (next.has(code)) next.delete(code)
  else next.add(code)
  expanded.value = next
}
</script>

<template>
  <ul class="space-y-0.5 text-sm">
    <li v-for="n in visible" :key="n.node_code" :style="{ paddingLeft: `${(n.level - 1) * 16}px` }">
      <div
        class="flex cursor-pointer items-center gap-1 rounded px-1 py-0.5 hover:bg-secondary"
        :class="selected === n.node_code ? 'bg-primary/10 text-primary' : ''"
        :data-testid="`tree-node-${n.node_code}`"
        @click="emit('select', n.node_code)"
      >
        <button
          v-if="hasChildren(n.node_code)"
          class="w-4 text-muted-foreground"
          :data-testid="`tree-toggle-${n.node_code}`"
          @click.stop="toggle(n.node_code)"
        >
          {{ expanded.has(n.node_code) ? '▾' : '▸' }}
        </button>
        <span v-else class="w-4" />
        <span class="truncate">{{ n.name }}</span>
        <span v-if="n.count != null" class="ml-auto text-xs text-muted-foreground">{{ n.count }}</span>
      </div>
    </li>
  </ul>
</template>
