import { eq } from 'drizzle-orm'
import { getBankDb } from '../../db/client'
import { questions, questionTags, questionPoints, examPoints, knowledgeNodes, tutorials } from '../../db/schema.bank'
import { raiseApiError } from '../../utils/api-error'
import { allowAnswer } from '../../utils/auth'
import { difficultyLevelFromSystem } from '../../services/stats'
import { findQuestionGroup, groupMemberIds, effectiveFigures } from '../../utils/questionContext'

export default defineEventHandler((event) => {
  const id = getRouterParam(event, 'id')
  if (!id) raiseApiError(404, 'NOT_FOUND', '缺少题号')
  const db = getBankDb()

  const q = db.select().from(questions).where(eq(questions.questionId, id)).get()
  if (!q) raiseApiError(404, 'NOT_FOUND', `题目 ${id} 不存在`)

  // 无 answer:view：不返回答案/解析/易错点
  if (!allowAnswer(event)) {
    q.answer = null
    q.analysis = null
    q.pitfall = null
  }

  // 有效难度：系统回填优先（达标），否则人工初判
  const difficulty = q.difficultySystem != null
    ? { level: difficultyLevelFromSystem(q.difficultySystem), source: 'system' as const, calcAt: q.difficultyCalcAt, system: q.difficultySystem }
    : { level: q.difficultyManual, source: 'manual' as const, calcAt: null, system: null }

  const tags = db.select().from(questionTags).where(eq(questionTags.questionId, id)).all()
  // 有效插图：自身 + 所属题组共享插图（图挂在组内首个成员上，其余成员继承）
  const figs = effectiveFigures(db, id)
  const points = db.select({ pointCode: examPoints.pointCode, name: examPoints.name })
    .from(questionPoints)
    .innerJoin(examPoints, eq(examPoints.pointCode, questionPoints.pointCode))
    .where(eq(questionPoints.questionId, id))
    .all()

  // 题组聚合：共享材料 + 成员
  const group = findQuestionGroup(db, id)
  let groupInfo = null
  if (group) {
    groupInfo = { groupId: group.groupId, material: group.material, memberIds: groupMemberIds(group) }
  }

  // 主节点信息 + 教程（侧栏：节点说明 + 教程摘要 + 跳转；无教程标「待补」）
  const primaryTag = tags.find((t) => t.role === 'primary')
  let primaryNode = null
  let tutorial = null
  if (primaryTag) {
    primaryNode = db.select().from(knowledgeNodes).where(eq(knowledgeNodes.nodeCode, primaryTag.nodeCode)).get()
    if (primaryNode) {
      tutorial = db.select().from(tutorials).where(eq(tutorials.nodeCode, primaryNode.nodeCode)).get() ?? null
    }
  }

  return { question: q, difficulty, tags, figures: figs, points, group: groupInfo, primaryNode, tutorial }
})
