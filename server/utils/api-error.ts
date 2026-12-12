/**
 * 统一 API 错误：响应体 { error: { code, message } }（详细设计 §3 / §6.2）
 * 错误码：VALIDATION_ERROR / FORBIDDEN / NOT_FOUND / INTAKE_FAILED / RECOMMEND_EMPTY / UNAUTHORIZED
 */
import { createError } from 'h3'

export function raiseApiError(statusCode: number, code: string, message: string): never {
  throw createError({
    statusCode,
    statusMessage: code,
    message,
    data: { error: { code, message } },
  })
}

export const forbidden = (message = '无权限访问') => raiseApiError(403, 'FORBIDDEN', message)
export const unauthorized = (message = '请先登录') => raiseApiError(401, 'UNAUTHORIZED', message)
export const notFound = (message = '资源不存在') => raiseApiError(404, 'NOT_FOUND', message)
export const validationError = (message: string) => raiseApiError(400, 'VALIDATION_ERROR', message)
