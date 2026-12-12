<script setup lang="ts">
definePageMeta({ middleware: 'auth' })

const { data, error } = await useFetch('/api/me')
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
    </div>
  </section>
</template>
