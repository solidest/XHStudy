import { trend } from '../../services/stats'

export default defineEventHandler(() => {
  return trend({})
})
