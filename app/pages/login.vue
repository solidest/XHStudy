<script setup lang="ts">
import { Button } from '@/components/ui/button'

definePageMeta({ layout: 'default' })

const username = ref('')
const password = ref('')
const error = ref('')
const pending = ref(false)
const { fetch } = useUserSession()

async function submit() {
  error.value = ''
  pending.value = true
  try {
    await $fetch('/api/auth/login', {
      method: 'POST',
      body: { username: username.value, password: password.value },
    })
    await fetch()
    await navigateTo('/')
  } catch (e: unknown) {
    // h3 错误响应体：{ statusCode, statusMessage, data: { error: { code, message } } }
    const body = (e as { data?: { data?: { error?: { message?: string } }; error?: { message?: string }; statusMessage?: string } })?.data
    error.value = body?.data?.error?.message ?? body?.error?.message ?? body?.statusMessage ?? '登录失败'
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <div class="mx-auto max-w-sm space-y-4 py-10">
    <h1 data-testid="login-title" class="text-xl font-semibold">登录</h1>
    <form class="space-y-3" @submit.prevent="submit">
      <div class="space-y-1">
        <label for="username" class="text-sm text-muted-foreground">用户名</label>
        <input
          id="username"
          v-model="username"
          data-testid="input-username"
          name="username"
          autocomplete="username"
          class="w-full rounded border px-3 py-2 text-sm"
        >
      </div>
      <div class="space-y-1">
        <label for="password" class="text-sm text-muted-foreground">密码</label>
        <input
          id="password"
          v-model="password"
          data-testid="input-password"
          name="password"
          type="password"
          autocomplete="current-password"
          class="w-full rounded border px-3 py-2 text-sm"
        >
      </div>
      <p v-if="error" data-testid="login-error" class="text-sm text-destructive">{{ error }}</p>
      <Button
        type="submit"
        data-testid="btn-submit-login"
        :disabled="pending"
        class="w-full"
      >
        {{ pending ? '登录中…' : '登录' }}
      </Button>
    </form>
    <p class="text-xs text-muted-foreground">
      演练账号：student / teacher / researcher / content_admin / sys_admin（密码见 seed 脚本）。
    </p>
  </div>
</template>
