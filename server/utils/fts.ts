/**
 * FTS5 中文按字切分（详细设计 §1.4 / 技术栈 §2.2）。
 * 中文无分词：入库前对中文字段按字切分（字间加空格）写入 FTS 表；检索词同样切分后 MATCH。
 */

/** 中文字符（CJK 统一表意文字）逐字加空格，其余（ASCII/数字）原样保留 */
export function splitCjk(text: string): string {
  return text
    .replace(/[一-鿿]/g, (c) => ` ${c} `)
    .replace(/\s+/g, ' ')
    .trim()
}

/** 构造 FTS5 MATCH 查询：切分后空格相连（AND 语义） */
export function toMatchQuery(keyword: string): string {
  const parts = splitCjk(keyword).split(' ').filter(Boolean)
  // 每个 token 加引号，避免特殊字符；空格连接 = AND
  return parts.map((p) => `"${p.replace(/"/g, '""')}"`).join(' ')
}

/** 拼接题目全文（题干+选项+答案+解析+易错点），供 FTS 建索引 */
export function buildFtsContent(q: {
  stem: string
  options_json?: string | null
  answer?: string | null
  analysis?: string | null
  pitfall?: string | null
}): string {
  let options: string
  try {
    options = (JSON.parse(q.options_json ?? '[]') as string[]).join(' ')
  } catch {
    options = q.options_json ?? ''
  }
  return splitCjk([q.stem, options, q.answer ?? '', q.analysis ?? '', q.pitfall ?? ''].join(' '))
}
