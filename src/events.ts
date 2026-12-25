import type {
  DebuffContext,
  GameResponsePayload,
  TriggeredThreshold,
} from './types'
import { formatMapCode, normalizePositiveNumber } from './utils'

export const MAP_UPDATE_PATHS = new Set([
  '/kcsapi/api_get_member/mapinfo',
  '/kcsapi/api_req_map/select_eventmap_rank',
  '/kcsapi/api_req_map/start',
])

export const isMapUpdatePath = (path: string | undefined): boolean =>
  typeof path === 'string' && MAP_UPDATE_PATHS.has(path)

/**
 * Inspects a game.response event detail for map debuff completion flags.
 *
 * Returns the trigger scenario ('port', 'battleresult', or 'airdefense'),
 * or null when no debuff flag is present.
 */
export const checkDebuffFlag = (
  detail: GameResponsePayload | undefined,
): DebuffContext | null => {
  if (!detail || typeof detail.path !== 'string') {
    return null
  }
  const { path, body } = detail
  if (!body || typeof body !== 'object') {
    return null
  }

  if (
    path === '/kcsapi/api_port/port' &&
    body.api_event_object?.api_m_flag2 === 1
  ) {
    return 'port'
  }

  if (
    path.startsWith('/kcsapi') &&
    path.endsWith('/battleresult') &&
    body.api_m2 === 1
  ) {
    return 'battleresult'
  }

  if (
    (path === '/kcsapi/api_req_map/next' ||
      path === '/kcsapi/api_req_map/start') &&
    body.api_destruction_battle?.api_m2 === 1
  ) {
    return 'airdefense'
  }

  return null
}

/**
 * Returns active event maps whose remaining HP is positive and at or below
 * their configured positive threshold, sorted by map ID ascending.
 */
export const findTriggeredThresholds = (
  mapInfoList: unknown,
  limits: unknown,
): TriggeredThreshold[] => {
  if (
    !Array.isArray(mapInfoList) ||
    limits == null ||
    typeof limits !== 'object'
  ) {
    return []
  }

  const mapsById = new Map<number, Record<string, any>>()
  for (const entry of mapInfoList) {
    if (
      entry != null &&
      typeof entry === 'object' &&
      typeof entry.api_id === 'number' &&
      Number.isInteger(entry.api_id) &&
      entry.api_id > 0
    ) {
      mapsById.set(entry.api_id, entry)
    }
  }

  const triggered: TriggeredThreshold[] = []
  for (const [rawId, rawLimit] of Object.entries(
    limits as Record<string, unknown>,
  )) {
    const id = Number(rawId)
    if (!Number.isInteger(id) || id <= 0) continue
    const limit = normalizePositiveNumber(rawLimit)
    if (limit <= 0) continue
    const map = mapsById.get(id)
    const now = map?.api_eventmap?.api_now_maphp
    if (typeof now === 'number' && Number.isFinite(now) && now > 0 && now <= limit) {
      triggered.push({
        id,
        code: formatMapCode(id),
        now,
        limit,
      })
    }
  }

  triggered.sort((a, b) => a.id - b.id)
  return triggered
}
