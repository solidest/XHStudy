import { createReadStream, existsSync, statSync } from 'node:fs'
import { resolve, sep, normalize } from 'node:path'
import { sendStream, setResponseHeader, createError } from 'h3'

const FIG_ROOT = resolve(process.cwd(), 'storage', 'figures')

const MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
}

export default defineEventHandler((event) => {
  const p = getRouterParam(event, 'path') ?? ''
  // 防目录穿越：normalize 后必须仍位于 FIG_ROOT 内
  const full = normalize(resolve(FIG_ROOT, p))
  if (!full.startsWith(FIG_ROOT + sep) && full !== FIG_ROOT) {
    throw createError({ statusCode: 403, statusMessage: 'FORBIDDEN' })
  }
  if (!existsSync(full) || !statSync(full).isFile()) {
    throw createError({ statusCode: 404, statusMessage: 'NOT_FOUND' })
  }
  const ext = (p.split('.').pop() ?? '').toLowerCase()
  const mime = MIME[ext] ?? 'application/octet-stream'
  setResponseHeader(event, 'Content-Type', mime)
  setResponseHeader(event, 'Cache-Control', 'public, max-age=86400')
  return sendStream(event, createReadStream(full))
})
