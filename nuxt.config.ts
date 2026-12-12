import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2026-07-15',
  devtools: { enabled: true },

  modules: [
    '@pinia/nuxt',
    '@vueuse/nuxt',
    'shadcn-nuxt',
    'nuxt-auth-utils',
    '@nuxt/eslint',
  ],

  css: ['~/assets/css/main.css'],

  shadcn: {
    /** 组件前缀，默认空；组件统一放入 app/components/ui */
    prefix: '',
    componentDir: './app/components/ui',
  },

  vite: {
    plugins: [tailwindcss()],
  },

  nitro: {
    // better-sqlite3 为 native 模块，必须外置（不可被打包）
    externals: {
      external: ['better-sqlite3'],
    },
  },

  runtimeConfig: {
    // nuxt-auth-utils 0.6.x：会话由 appSecret（NUXT_APP_SECRET）派生密封
    // 生产环境必须用 `openssl rand -base64 32` 生成并通过 NUXT_APP_SECRET 覆盖
    appSecret: process.env.NUXT_APP_SECRET || 'dev-only-insecure-app-secret-00000000000000',
    public: {
      appName: '小黑学地理',
      siteNotice: '仅供个人学习与研究使用',
    },
  },

  typescript: {
    strict: true,
    typeCheck: true,
  },
})
