<script setup lang="ts">
import { ROLE_LABELS } from '#shared/types'

const { effectiveRoles } = useRole()

const label = computed(() =>
  effectiveRoles.value.length ? effectiveRoles.value.map((r) => ROLE_LABELS[r]).join(' / ') : '游客',
)
</script>

<template>
  <!-- data-testid 定位规范样例：稳定的 testid 契约，禁用 text=/DOM 结构定位 -->
  <span
    data-testid="role-badge"
    :data-role="effectiveRoles.join(',')"
    class="rounded-full bg-secondary px-2 py-0.5 text-xs text-secondary-foreground"
  >
    {{ label }}
  </span>
</template>
