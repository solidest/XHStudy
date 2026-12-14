import { heatmap, HEATMAP_TYPES, type HeatmapMetric, type HeatmapType } from '../../../services/stats'
import { raiseApiError } from '../../../utils/api-error'

export default defineEventHandler((event) => {
  const type = getRouterParam(event, 'type') as HeatmapType
  if (!HEATMAP_TYPES.includes(type)) {
    raiseApiError(400, 'VALIDATION_ERROR', `未知热力图类型：${type}`)
  }
  const metric = (getQuery(event).metric as HeatmapMetric) ?? 'score'
  const level = Number(getQuery(event).level ?? 4)
  return heatmap(type, {}, metric, level)
})
