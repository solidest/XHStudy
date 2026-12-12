/**
 * 路由守卫（仅前端跳转体验，非安全边界）：未登录访问受保护页面重定向到 /login。
 * 真实权限判定在服务端。
 */
export default defineNuxtRouteMiddleware(() => {
  const { loggedIn } = useUserSession()
  if (!loggedIn.value) {
    return navigateTo('/login')
  }
})
