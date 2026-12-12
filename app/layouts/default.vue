<script setup lang="ts">
const { loggedIn, user, clear } = useUserSession()
const { can } = useRole()
const config = useRuntimeConfig()

async function onLogout() {
  await clear()
  await navigateTo('/')
}
</script>

<template>
  <div class="min-h-screen bg-background">
    <header
      data-testid="app-header"
      class="sticky top-0 z-40 border-b bg-background/95 backdrop-blur"
    >
      <div class="mx-auto flex h-14 max-w-7xl items-center justify-between px-4">
        <NuxtLink to="/" class="flex items-center gap-2 font-semibold">
          <span data-testid="app-brand">{{ config.public.appName }}</span>
        </NuxtLink>

        <nav class="flex items-center gap-4 text-sm">
          <NuxtLink to="/" data-testid="nav-home">检索</NuxtLink>
          <NuxtLink to="/analysis" data-testid="nav-analysis">分析</NuxtLink>
          <NuxtLink v-if="can('paper:view') || can('paper:export')" to="/paper" data-testid="nav-paper">组卷</NuxtLink>
          <NuxtLink v-if="can('personal:use')" to="/me" data-testid="nav-me">个人</NuxtLink>
          <NuxtLink v-if="can('user:manage') || can('content:manage')" to="/admin" data-testid="nav-admin">
            后台
          </NuxtLink>

          <RoleBadge />
          <template v-if="loggedIn">
            <span data-testid="nav-user" class="flex items-center gap-2 text-muted-foreground">
              <span data-testid="nav-username">{{ user?.username }}</span>
            </span>
            <button
              data-testid="btn-logout"
              class="rounded border px-2 py-1 text-muted-foreground hover:text-foreground"
              @click="onLogout"
            >
              退出
            </button>
          </template>
          <NuxtLink v-else to="/login" data-testid="nav-login">登录</NuxtLink>
        </nav>
      </div>
    </header>

    <main class="mx-auto max-w-7xl px-4 py-6">
      <slot />
    </main>

    <footer class="border-t py-4 text-center text-xs text-muted-foreground">
      {{ config.public.siteNotice }}
    </footer>
  </div>
</template>
