/**
 * 生产运行安全：未显式设置 NUXT_APP_SECRET 时阻断启动，避免会话用已知默认密钥签名可被伪造。
 * 注：Nitro 插件仅在服务器运行时执行，不影响 nuxt prepare/build/typecheck。
 */
export default defineNitroPlugin(() => {
  if (process.env.NODE_ENV === 'production' && !process.env.NUXT_APP_SECRET) {
    throw new Error('生产环境必须设置 NUXT_APP_SECRET（openssl rand -base64 32）')
  }
})
