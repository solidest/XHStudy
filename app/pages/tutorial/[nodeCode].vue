<script setup lang="ts">
const route = useRoute()
const nodeCode = computed(() => route.params.nodeCode as string)

const { data } = await useFetch(`/api/tutorials/${nodeCode.value}`, {
  key: `tutorial-${nodeCode.value}`,
})
</script>

<template>
  <div class="mx-auto max-w-3xl space-y-4">
    <template v-if="data">
      <header data-testid="tutorial-header" class="space-y-1">
        <h1 data-testid="tutorial-title" class="text-2xl font-bold">{{ data.node.name }}</h1>
        <p class="font-mono text-xs text-muted-foreground">{{ data.node.nodeCode }}</p>
        <p v-if="data.node.description" class="text-sm">{{ data.node.description }}</p>
      </header>

      <div v-if="data.tutorial" class="rounded-lg border p-4">
        <h2 class="mb-2 text-sm font-semibold">{{ data.tutorial.title || '教程要点' }}</h2>
        <p data-testid="tutorial-content" class="whitespace-pre-line text-sm">{{ data.tutorial.content }}</p>
      </div>
      <p v-else data-testid="tutorial-pending" class="rounded-lg border p-4 text-sm text-muted-foreground">
        该节点教程待补
      </p>
    </template>
  </div>
</template>
