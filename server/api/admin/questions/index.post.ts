import { z } from 'zod'
import { eq } from 'drizzle-orm'
import { getBankDb } from '../../../db/client'
import { questions } from '../../../db/schema.bank'
import { requireUser, requirePermission } from '../../../utils/auth'
import { writeAudit } from '../../../utils/audit'

const schema = z.object({
  questionId: z.string().min(1),
  year: z.number().int(),
  paperType: z.enum(['文综', '等级考']),
  questionType: z.enum(['单选', '填空', '简答', '论述', '作图']),
  score: z.number(),
  stem: z.string().min(1),
  optionsJson: z.string().nullable().optional(),
  answer: z.string().nullable().optional(),
  analysis: z.string().nullable().optional(),
  pitfall: z.string().nullable().optional(),
  isOpen: z.number().int().min(0).max(1).optional(),
  rubric: z.string().nullable().optional(),
  abilityLevel: z.enum(['识记', '理解', '应用', '评价']).nullable().optional(),
  sceneTheme: z.string().nullable().optional(),
  regionScope: z.enum(['中国', '世界', '北京本地']).nullable().optional(),
  regionName: z.string().nullable().optional(),
  figureType: z.enum(['区域图', '等值线', '剖面', '统计图', '框图', '景观照片']).nullable().optional(),
  figureMissing: z.number().int().min(0).max(1).optional(),
  sourceRef: z.string().nullable().optional(),
  difficultyManual: z.enum(['易', '中', '难']).nullable().optional(),
})

/** 题目新增/编辑（upsert，留痕） */
export default defineEventHandler(async (event) => {
  requirePermission(event, 'content:manage')
  const user = requireUser(event)
  const parsed = schema.safeParse(await readBody(event))
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: parsed.error.issues.map((i) => i.message).join('；') })
  }
  const db = getBankDb()
  const d = parsed.data
  const existing = db.select().from(questions).where(eq(questions.questionId, d.questionId)).get()
  const isNew = !existing
  db.insert(questions)
    .values({
      questionId: d.questionId,
      year: d.year,
      paperType: d.paperType,
      questionType: d.questionType,
      score: d.score,
      stem: d.stem,
      optionsJson: d.optionsJson ?? null,
      answer: d.answer ?? null,
      analysis: d.analysis ?? null,
      pitfall: d.pitfall ?? null,
      isOpen: d.isOpen ?? 0,
      rubric: d.rubric ?? null,
      abilityLevel: d.abilityLevel ?? null,
      sceneTheme: d.sceneTheme ?? null,
      regionScope: d.regionScope ?? null,
      regionName: d.regionName ?? null,
      figureType: d.figureType ?? null,
      figureMissing: d.figureMissing ?? 0,
      sourceRef: d.sourceRef ?? null,
      difficultyManual: d.difficultyManual ?? null,
    })
    .onConflictDoUpdate({
      target: questions.questionId,
      set: {
        year: d.year,
        paperType: d.paperType,
        questionType: d.questionType,
        score: d.score,
        stem: d.stem,
        optionsJson: d.optionsJson ?? null,
        answer: d.answer ?? null,
        analysis: d.analysis ?? null,
        pitfall: d.pitfall ?? null,
        isOpen: d.isOpen ?? 0,
        rubric: d.rubric ?? null,
        abilityLevel: d.abilityLevel ?? null,
        sceneTheme: d.sceneTheme ?? null,
        regionScope: d.regionScope ?? null,
        regionName: d.regionName ?? null,
        figureType: d.figureType ?? null,
        figureMissing: d.figureMissing ?? 0,
        sourceRef: d.sourceRef ?? null,
        difficultyManual: d.difficultyManual ?? null,
      },
    })
    .run()

  writeAudit({
    actorId: user.id,
    action: isNew ? '增' : '改',
    target: `question:${d.questionId}`,
    detail: `${isNew ? '新增' : '编辑'}题目 ${d.questionId}`,
  })
  return { ok: true, questionId: d.questionId, created: isNew }
})
