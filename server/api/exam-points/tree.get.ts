import { asc } from 'drizzle-orm'
import { getBankDb } from '../../db/client'
import { examPoints } from '../../db/schema.bank'

export default defineEventHandler(() => {
  const db = getBankDb()
  const points = db.select().from(examPoints).orderBy(asc(examPoints.pointCode)).all()
  return {
    points: points.map((p) => ({
      point_code: p.pointCode,
      name: p.name,
      module_code: p.moduleCode,
      parent_code: p.parentCode,
      description: p.description,
    })),
  }
})
