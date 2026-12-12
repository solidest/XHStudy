<script setup lang="ts">
definePageMeta({ middleware: 'auth' })

interface AdminUser {
  id: string
  username: string
  nickname: string | null
}

const { can } = useRole()
const canManage = computed(() => can('user:manage'))

// 仅系统管理员发起请求；非管理员不请求，避免越权 403 污染审计日志
const { data, error } = await useAsyncData<{ users: AdminUser[] }>('admin-users', async () => {
  if (!canManage.value) return { users: [] as AdminUser[] }
  return await $fetch<{ users: AdminUser[] }>('/api/admin/users')
})

const users = computed<AdminUser[]>(() => data.value?.users ?? [])
</script>

<template>
  <section class="space-y-6">
    <h1 data-testid="admin-title" class="text-2xl font-bold">后台管理</h1>

    <p v-if="!can('user:manage')" data-testid="admin-forbidden" class="text-sm text-destructive">
      无后台管理权限
    </p>

    <template v-else>
      <p v-if="error" data-testid="admin-error" class="text-sm text-destructive">
        加载失败（{{ error?.statusCode }}）
      </p>
      <div v-else data-testid="admin-user-list" class="space-y-2">
        <div
          v-for="u in users"
          :key="u.id"
          data-testid="admin-user-row"
          class="flex items-center justify-between rounded-lg border p-3 text-sm"
        >
          <span>{{ u.username }}</span>
          <span class="text-muted-foreground">{{ u.nickname || '—' }}</span>
        </div>
      </div>
    </template>
  </section>
</template>
