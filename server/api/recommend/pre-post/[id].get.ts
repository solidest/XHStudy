import { recommendPrePost } from '../../../services/recommend'
import { requirePersonal } from '../../../utils/auth'
import { raiseApiError } from '../../../utils/api-error'

export default defineEventHandler((event) => {
  requirePersonal(event)
  const id = getRouterParam(event, 'id')
  if (!id) raiseApiError(404, 'NOT_FOUND', '缺少题号')
  return recommendPrePost(id)
})
