import tailwindcss from '@tailwindcss/vite'

const appSecret = process.env.NUXT_APP_SECRET

export default defineNuxtConfig({
  compatibilityDate: '2026-07-15',
  devtools: { enabled: true },

  app: {
    head: {
      htmlAttrs: { lang: 'zh-CN' },
      title: '小黑学地理 · 北京高考地理真题题库',
      meta: [
        { name: 'description', content: '北京高考地理（2014—2025）真题题库与知识体系，含多维检索、高级分析、组卷导出。' },
      ],
    },
  },

  modules: [
    '@pinia/nuxt',
    '@vueuse/nuxt',
    'shadcn-nuxt',
    'nuxt-auth-utils',
    '@nuxt/eslint',
  ],

  css: ['~/assets/css/main.css'],

  // 组件按文件名自动导入（不加目录前缀），便于 tree/KnowledgeTree 等按名引用
  components: [{ path: '~/components', pathPrefix: false }],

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
    // nuxt-auth-utils 0.6.x：会话由 appSecret（NUXT_APP_SECRET）派生密封。
    // 开发/测试无 secret 时用固定值；生产必须显式设置（由 server/plugins/app-secret.ts 启动时阻断）
    appSecret: appSecret || (process.env.NODE_ENV === 'production' ? undefined : 'dev-only-insecure-app-secret-00000000000000'),
    /** 游客能否查看答案/解析（后台可关，默认可见，需求 5.10） */
    guestCanViewAnswers: true,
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
