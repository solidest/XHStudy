/**
 * 试卷导出：docx 服务端直出（禁前端 HTML→Word，中文版式由 docx 包保证）。
 * 题号重排 + 分值合计 + 出处脚注 + 可选答案/配图。
 */
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { inArray } from 'drizzle-orm'
import { Document, Packer, Paragraph, TextRun, HeadingLevel, ImageRun } from 'docx'
import { getBankDb } from '../db/client'
import { questions } from '../db/schema.bank'
import { findQuestionGroup, effectiveFigures } from '../utils/questionContext'

export interface ExportOptions {
  questionIds: string[]
  withAnswers: boolean
  withFigures: boolean
  title?: string
}

interface QuestionRow {
  questionId: string
  year: number
  paperType: string
  questionType: string
  score: number
  stem: string
  optionsJson: string | null
  answer: string | null
  analysis: string | null
  /** 题组共享材料（存在时拼接在小题题干前） */
  material?: string | null
}

function fetchOrderedQuestions(opts: ExportOptions): QuestionRow[] {
  const db = getBankDb()
  const rows = db.select().from(questions).where(inArray(questions.questionId, opts.questionIds)).all() as QuestionRow[]
  for (const r of rows) {
    r.material = findQuestionGroup(db, r.questionId)?.material ?? null
  }
  const order = new Map(opts.questionIds.map((id, i) => [id, i]))
  rows.sort((a, b) => (order.get(a.questionId) ?? 0) - (order.get(b.questionId) ?? 0))
  return rows
}

export async function exportDocx(opts: ExportOptions): Promise<Buffer> {
  const db = getBankDb()
  const rows = fetchOrderedQuestions(opts)

  const totalScore = rows.reduce((s, q) => s + q.score, 0)
  const children: Paragraph[] = []

  children.push(new Paragraph({
    text: opts.title || '小黑学地理 · 组卷练习',
    heading: HeadingLevel.TITLE,
  }))
  children.push(new Paragraph({
    children: [new TextRun({ text: `总分 ${totalScore} 分 共 ${rows.length} 题 建议用时 ${Math.round(totalScore * 1.5)} 分钟`, size: 22 })],
  }))

  for (let i = 0; i < rows.length; i++) {
    const q = rows[i]!
    const options: string[] = []
    try {
      options.push(...(JSON.parse(q.optionsJson ?? '[]') as string[]))
    } catch { /* ignore */ }

    const fullStem = q.material ? `${q.material}\n${q.stem}` : q.stem
    children.push(new Paragraph({
      children: [new TextRun({ text: `${i + 1}．（${q.score} 分）${fullStem}`, bold: true, size: 24 })],
    }))
    for (const opt of options) {
      children.push(new Paragraph({ children: [new TextRun({ text: opt, size: 22 })], indent: { left: 360 } }))
    }

    // 配图（含题组共享插图）
    if (opts.withFigures) {
      const figs = effectiveFigures(db, q.questionId)
      for (const f of figs) {
        const abs = resolve(process.cwd(), f.path)
        if (!existsSync(abs)) continue
        const data = readFileSync(abs)
        const ext = f.path.split('.').pop()?.toLowerCase()
        const imgType = ext === 'png' ? 'png' : ext === 'gif' ? 'gif' : 'jpg'
        const w = f.width ?? 800
        const h = f.height ?? 600
        const ratio = Math.min(420 / w, 300 / h)
        children.push(new Paragraph({
          children: [new ImageRun({ type: imgType, data, transformation: { width: Math.round(w * ratio), height: Math.round(h * ratio) } })],
        }))
        if (f.caption) {
          children.push(new Paragraph({ children: [new TextRun({ text: f.caption, size: 18, color: '666666' })], alignment: 'center' }))
        }
      }
    }

    // 答案 + 解析
    if (opts.withAnswers) {
      if (q.answer) children.push(new Paragraph({ children: [new TextRun({ text: `【答案】${q.answer}`, size: 20, color: '005A9C' })] }))
      if (q.analysis) children.push(new Paragraph({ children: [new TextRun({ text: `【解析】${q.analysis}`, size: 20, color: '606060' })] }))
    }
  }

  children.push(new Paragraph({}))
  children.push(new Paragraph({
    children: [new TextRun({ text: '出处：北京高考地理真题（2014—2025）· 仅供个人学习与研究使用', size: 18, color: '888888' })],
    alignment: 'center',
  }))

  const doc = new Document({
    sections: [{
      properties: {},
      children,
    }],
  })

  return Buffer.from(await Packer.toBuffer(doc))
}

/** 打印样式 HTML（供 Playwright PDF 导出） */
function buildPaperHtml(rows: QuestionRow[], opts: ExportOptions): string {
  const db = getBankDb()
  const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  const totalScore = rows.reduce((s, q) => s + q.score, 0)
  const title = escapeHtml(opts.title || '小黑学地理 · 组卷练习')
  const parts: string[] = []
  parts.push(`<h1 style="text-align:center">${title}</h1>`)
  parts.push(`<p style="text-align:center;color:#666">总分 ${totalScore} 分 共 ${rows.length} 题 建议用时 ${Math.round(totalScore * 1.5)} 分钟</p>`)

  for (let i = 0; i < rows.length; i++) {
    const q = rows[i]!
    const options: string[] = []
    try {
      options.push(...(JSON.parse(q.optionsJson ?? '[]') as string[]))
    } catch { /* ignore */ }
    parts.push(`<div style="margin:12px 0;page-break-inside:avoid">`)
    const fullStem = q.material ? `${q.material}\n${q.stem}` : q.stem
    parts.push(`<p><b>${i + 1}．（${q.score} 分）</b>${escapeHtml(fullStem)}</p>`)
    for (const opt of options) parts.push(`<p style="margin-left:24px">${escapeHtml(opt)}</p>`)

    // 配图（含题组共享插图，base64 内联）
    if (opts.withFigures) {
      const figs = effectiveFigures(db, q.questionId)
      for (const f of figs) {
        const abs = resolve(process.cwd(), f.path)
        if (!existsSync(abs)) continue
        const mime = f.path.toLowerCase().endsWith('.png') ? 'image/png' : f.path.toLowerCase().endsWith('.gif') ? 'image/gif' : 'image/jpeg'
        const dataUrl = `data:${mime};base64,${readFileSync(abs).toString('base64')}`
        const maxW = 420
        const style = f.width && f.width > maxW ? `style="max-width:${maxW}px"` : ''
        parts.push(`<p style="text-align:center"><img src="${dataUrl}" ${style}></p>`)
        if (f.caption) parts.push(`<p style="text-align:center;color:#666;font-size:12px">${escapeHtml(f.caption)}</p>`)
      }
    }

    if (opts.withAnswers) {
      if (q.answer) parts.push(`<p style="color:#005A9C">【答案】${escapeHtml(q.answer)}</p>`)
      if (q.analysis) parts.push(`<p style="color:#666">【解析】${escapeHtml(q.analysis)}</p>`)
    }
    parts.push(`</div>`)
  }
  parts.push(`<p style="text-align:center;color:#999;font-size:12px">出处：北京高考地理真题（2014—2025）· 仅供个人学习与研究使用</p>`)
  return `<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:'Songti SC','SimSun',serif;font-size:14px;line-height:1.6}</style></head><body>${parts.join('\n')}</body></html>`
}

/** PDF 导出（Playwright 打印样式 HTML → PDF） */
export async function exportPdf(opts: ExportOptions): Promise<Buffer> {
  const rows = fetchOrderedQuestions(opts)
  const html = buildPaperHtml(rows, opts)
  const { chromium } = await import('playwright-core')
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage()
    await page.setContent(html, { waitUntil: 'load' })
    const pdf = await page.pdf({ format: 'A4', printBackground: true, margin: { top: '20mm', bottom: '20mm', left: '18mm', right: '18mm' } })
    return pdf
  } finally {
    await browser.close()
  }
}
