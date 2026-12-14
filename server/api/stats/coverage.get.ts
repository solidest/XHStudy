import { coverageBoard } from '../../services/stats'

export default defineEventHandler(() => {
  return coverageBoard()
})
