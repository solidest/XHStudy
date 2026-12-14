import { z } from 'zod'
import { exportDocx, exportPdf } from '../../services/exporter'
import { requirePermission } from '../../utils/auth'
import { raiseApiError } from '../../utils/api-error'

const schema = z.object({
  questionIds: z.array(z.string()).min(1),
  withAnswers: z.boolean().default(true),
  withFigures: z.boolean().default(true),
  title: z.string().optional(),
  format: z.enum(['docx', 'pdf']).default('docx'),
})

export default defineEventHandler(async (event) => {
  requirePermission(event, 'paper:export')
  const parsed = schema.safeParse(await readBody(event))
  if (!parsed.success) {
    raiseApiError(400, 'VALIDATION_ERROR', parsed.error.issues.map((i) => i.message).join('；'))
  }

  const opts = {
    questionIds: parsed.data.questionIds,
    withAnswers: parsed.data.withAnswers,
    withFigures: parsed.data.withFigures,
    title: parsed.data.title,
  }

  if (parsed.data.format === 'docx') {
    const buffer = await exportDocx(opts)
    setResponseHeader(event, 'Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
    setResponseHeader(event, 'Content-Disposition', 'attachment; filename="paper.docx"')
    return buffer
  }

  const pdf = await exportPdf(opts)
  setResponseHeader(event, 'Content-Type', 'application/pdf')
  setResponseHeader(event, 'Content-Disposition', 'attachment; filename="paper.pdf"')
  return pdf
})
