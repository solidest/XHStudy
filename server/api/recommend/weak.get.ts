import { recommendWeak } from '../../services/recommend'
import { requirePersonal } from '../../utils/auth'

export default defineEventHandler((event) => {
  const user = requirePersonal(event)
  return recommendWeak(user.id)
})
