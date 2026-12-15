<script setup lang="ts">
interface Figure {
  figureId: string
  path: string
  caption: string | null
  width: number | null
  height: number | null
}

const props = defineProps<{ figure: Figure }>()

const zoomed = ref(false)

const src = computed(() => `/api/figures/${props.figure.path.replace(/^storage\/figures\//, '')}`)
</script>

<template>
  <figure class="space-y-1">
    <img
      :src="src"
      :alt="figure.caption ?? ''"
      class="max-h-96 max-w-full cursor-zoom-in rounded border"
      loading="lazy"
      @click="zoomed = true"
    >
    <figcaption v-if="figure.caption" class="text-xs text-muted-foreground">{{ figure.caption }}</figcaption>
    <a :href="src" download class="text-xs text-primary hover:underline">下载原图</a>

    <!-- 放大层（点击遮罩关闭） -->
    <div
      v-if="zoomed"
      data-testid="figure-zoom"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      @click="zoomed = false"
    >
      <img :src="src" class="max-h-[90vh] max-w-[90vw]" >
    </div>
  </figure>
</template>
