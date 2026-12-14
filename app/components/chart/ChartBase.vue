<script setup lang="ts">
import { defineAsyncComponent, onMounted, ref } from 'vue'

const props = defineProps<{
  option: Record<string, unknown>
  height?: string
}>()

const emit = defineEmits<{ click: [params: unknown]; mouseup: [params: unknown] }>()

// 全部客户端加载：vue-echarts 用 tree-shakeable echarts/core，需先注册模块再渲染
const VChart = defineAsyncComponent(() => import('vue-echarts'))
const ready = ref(false)
const innerChart = ref<{ getDataURL: (opts?: { pixelRatio?: number; backgroundColor?: string }) => string } | null>(null)

onMounted(async () => {
  const { use } = await import('echarts/core')
  const { CanvasRenderer } = await import('echarts/renderers')
  const { HeatmapChart, GraphChart, LineChart, BarChart } = await import('echarts/charts')
  const { GridComponent, TooltipComponent, LegendComponent, VisualMapComponent } = await import('echarts/components')
  use([
    CanvasRenderer,
    HeatmapChart,
    GraphChart,
    LineChart,
    BarChart,
    GridComponent,
    TooltipComponent,
    LegendComponent,
    VisualMapComponent,
  ])
  ready.value = true
})

// 暴露导出 PNG 方法
function getDataURL(opts?: { pixelRatio?: number; backgroundColor?: string }): string | undefined {
  return innerChart.value?.getDataURL(opts)
}
// 暴露底层 echarts 实例，供图视图回写节点坐标
function getEcharts() {
  return (innerChart.value as unknown as { chart?: unknown } | null)?.chart
}
defineExpose({ getDataURL, getEcharts })

void props
</script>

<template>
  <ClientOnly>
    <VChart
      v-if="ready"
      ref="innerChart"
      :option="option"
      autoresize
      class="w-full"
      :style="{ height: height || '400px' }"
      @click="(p: unknown) => emit('click', p)"
      @mouseup="(p: unknown) => emit('mouseup', p)"
    />
  </ClientOnly>
</template>
