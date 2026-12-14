import { getSetting } from '../../services/settings'
import { requirePermission } from '../../utils/auth'

/** 后台设置读取（内容管理员/系统管理员） */
export default defineEventHandler((event) => {
  requirePermission(event, 'content:manage')
  return {
    guestCanViewAnswers: (getSetting('guestCanViewAnswers') ?? 'true') === 'true',
  }
})
