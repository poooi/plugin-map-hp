import type { APIMstMapinfo } from 'kcsapi/api_start2/getData/response'
import { createSelector } from 'reselect'
import {
  configSelector,
  constSelector,
  type Dictionary,
  type IMapInfo,
  type IState,
} from 'views/utils/selectors'

import type { MapGaugeItem } from './types'
import {
  clampPercent,
  formatMapCode,
  getConfigValue,
  getHpStyle,
  getMapType,
  MAP_RANKS,
  normalizePositiveInt,
  normalizePositiveNumber,
} from './utils'

const EMPTY_CONST_MAPS: Dictionary<APIMstMapinfo> = {}
const EMPTY_LIMITS: Record<string, number> = {}
const EMPTY_ITEMS: MapGaugeItem[] = []

export interface MapHpViewModel {
  hasLoadedMaps: boolean
  hiddenClearedCount: number
  items: MapGaugeItem[]
}

const isValidMapId = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value > 0

const mapItemEqual = (a: MapGaugeItem, b: MapGaugeItem): boolean =>
  a.id === b.id &&
  a.code === b.code &&
  a.name === b.name &&
  a.mapType === b.mapType &&
  a.isEvent === b.isEvent &&
  a.isCleared === b.isCleared &&
  a.now === b.now &&
  a.max === b.max &&
  a.percent === b.percent &&
  a.hpStyle === b.hpStyle &&
  a.rankKey === b.rankKey &&
  a.gaugeNum === b.gaugeNum &&
  a.isTransport === b.isTransport &&
  a.canSetThreshold === b.canSetThreshold &&
  a.limit === b.limit &&
  a.limitPercent === b.limitPercent &&
  a.isBelowThreshold === b.isBelowThreshold

const shallowLimitsEqual = (
  a: Record<string, number>,
  b: Record<string, number>,
): boolean => {
  if (a === b) return true
  const keysA = Object.keys(a)
  const keysB = Object.keys(b)
  if (keysA.length !== keysB.length) return false
  for (const key of keysA) {
    if (!Object.hasOwn(b, key) || a[key] !== b[key]) return false
  }
  return true
}

const mapsRawSelector = (state: IState) => state.info?.maps

const constMapsSelector = createSelector(
  [constSelector],
  (constState): Dictionary<APIMstMapinfo> =>
    constState?.$maps ?? EMPTY_CONST_MAPS,
)

// Leaf-narrowed config selectors so unrelated config mutations (e.g. poi
// window bounds, layout, audio settings) never invalidate map selectors.
export const clearedVisibleSelector = (state: IState): boolean =>
  Boolean(
    getConfigValue(configSelector(state), 'plugin.maphp.clearedVisible', false),
  )

const rawLimitsSelector = (state: IState): unknown =>
  getConfigValue<unknown>(configSelector(state), 'plugin.maphp.limits', EMPTY_LIMITS)

export const mapLimitsSelector = createSelector(
  [rawLimitsSelector],
  (raw): Record<string, number> => {
    if (!raw || typeof raw !== 'object') {
      return EMPTY_LIMITS
    }
    // poi writes config with lodash `set`/`setWith`, so numeric map ID paths
    // like `plugin.maphp.limits.591` create sparse arrays at runtime.
    // `Object.entries` reads only assigned indices without walking holes.
    const out: Record<string, number> = {}
    let count = 0
    for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
      const normalized = normalizePositiveNumber(value)
      if (normalized > 0) {
        out[key] = normalized
        count += 1
      }
    }
    return count === 0 ? EMPTY_LIMITS : out
  },
  { memoizeOptions: { resultEqualityCheck: shallowLimitsEqual } },
)

const isEligibleGaugeMap = (
  map: IMapInfo & { api_id: number },
  constMap: APIMstMapinfo | undefined,
): boolean => {
  if (map.api_eventmap) return true
  const required =
    normalizePositiveNumber(map.api_required_defeat_count) ||
    normalizePositiveNumber(constMap?.api_required_defeat_count)
  return required > 0
}

const isHiddenByClearedFilter = (
  map: IMapInfo & { api_id: number },
  mapType: ReturnType<typeof getMapType>,
): boolean =>
  Boolean(map.api_cleared) &&
  map.api_defeat_count === undefined &&
  mapType !== 'Event' &&
  mapType !== 'Normal'

// Single-pass memoized view model selector with per-item reference preservation.
// When only one map's HP or threshold changes, every unchanged sibling item
// retains its exact object identity so React.memo skips re-rendering it.
const createMapHpViewModelSelector = () => {
  let prevItemsById = new Map<number, MapGaugeItem>()
  let prevViewModel: MapHpViewModel = {
    hasLoadedMaps: false,
    hiddenClearedCount: 0,
    items: EMPTY_ITEMS,
  }

  return createSelector(
    [mapsRawSelector, constMapsSelector, clearedVisibleSelector, mapLimitsSelector],
    (rawMaps, constMaps, clearedVisible, limits): MapHpViewModel => {
      let hasLoadedMaps = false
      let hiddenClearedCount = 0
      const items: MapGaugeItem[] = []
      const nextItemsById = new Map<number, MapGaugeItem>()

      if (rawMaps && typeof rawMaps === 'object') {
        const rawList = Array.isArray(rawMaps) ? rawMaps : Object.values(rawMaps)
        for (const entry of rawList) {
          if (
            entry == null ||
            typeof entry !== 'object' ||
            !isValidMapId(entry.api_id)
          ) {
            continue
          }
          hasLoadedMaps = true
          const map = entry as IMapInfo & { api_id: number }
          const id = map.api_id
          const constMap = constMaps[String(id)]
          if (!isEligibleGaugeMap(map, constMap)) {
            continue
          }

          const mapType = getMapType(id)
          const isCleared = Boolean(map.api_cleared)

          if (isCleared && mapType === 'Normal') {
            continue
          }
          if (!clearedVisible && isHiddenByClearedFilter(map, mapType)) {
            hiddenClearedCount += 1
            continue
          }

          const eventMap = map.api_eventmap
          const isEvent = Boolean(eventMap)

          let now = 0
          let max = 0

          if (eventMap) {
            // Since the 2019 winter event, cleared event maps omit api_now_maphp
            // and api_max_maphp; fall back to const $maps.api_max_maphp.
            now = normalizePositiveNumber(eventMap.api_now_maphp)
            max =
              normalizePositiveNumber(eventMap.api_max_maphp) ||
              normalizePositiveNumber(constMap?.api_max_maphp) ||
              normalizePositiveNumber(map.api_max_maphp)
          } else {
            max =
              normalizePositiveNumber(map.api_required_defeat_count) ||
              normalizePositiveNumber(constMap?.api_required_defeat_count)
            const defeatCount =
              typeof map.api_defeat_count === 'number' &&
              Number.isFinite(map.api_defeat_count)
                ? Math.max(0, map.api_defeat_count)
                : undefined
            now = defeatCount === undefined ? 0 : Math.max(0, max - defeatCount)
          }

          const percent = max > 0 ? clampPercent((now / max) * 100) : 0
          const hpStyle = getHpStyle(percent)
          const rankKey =
            eventMap?.api_selected_rank != null
              ? MAP_RANKS[eventMap.api_selected_rank]
              : undefined
          // Prefer nested eventMap gauge metadata because poi updates only
          // api_eventmap.* on select_eventmap_rank while top-level fields may be stale.
          const gaugeNum = normalizePositiveInt(
            eventMap?.api_gauge_num ?? map.api_gauge_num,
          )
          const gaugeType = eventMap?.api_gauge_type ?? map.api_gauge_type
          const canSetThreshold = id > 100 || isEvent
          const limit = canSetThreshold
            ? normalizePositiveNumber(limits[String(id)])
            : 0
          const limitPercent =
            limit > 0 && max > 0 ? clampPercent((limit / max) * 100) : 0
          const isBelowThreshold = limit > 0 && now > 0 && now <= limit

          const candidate: MapGaugeItem = {
            id,
            code: formatMapCode(id),
            name: map.api_name || constMap?.api_name || '???',
            mapType,
            isEvent,
            isCleared,
            now,
            max,
            percent,
            hpStyle,
            rankKey,
            gaugeNum,
            isTransport: gaugeType === 3,
            canSetThreshold,
            limit,
            limitPercent,
            isBelowThreshold,
          }

          const prev = prevItemsById.get(id)
          const stableItem = prev && mapItemEqual(prev, candidate) ? prev : candidate
          items.push(stableItem)
          nextItemsById.set(id, stableItem)
        }
      }

      items.sort((a, b) => {
        if (a.isEvent !== b.isEvent) return a.isEvent ? -1 : 1
        return a.id - b.id
      })

      prevItemsById = nextItemsById

      const sameItems =
        items.length === prevViewModel.items.length &&
        items.every((item, index) => item === prevViewModel.items[index])
      const nextItems = sameItems
        ? prevViewModel.items
        : items.length === 0
          ? EMPTY_ITEMS
          : items

      if (
        prevViewModel.hasLoadedMaps === hasLoadedMaps &&
        prevViewModel.hiddenClearedCount === hiddenClearedCount &&
        prevViewModel.items === nextItems
      ) {
        return prevViewModel
      }

      prevViewModel = { hasLoadedMaps, hiddenClearedCount, items: nextItems }
      return prevViewModel
    },
  )
}

export const mapHpViewModelSelector = createMapHpViewModelSelector()

export const hasLoadedMapsSelector = (state: IState): boolean =>
  mapHpViewModelSelector(state).hasLoadedMaps

export const hiddenClearedCountSelector = (state: IState): number =>
  mapHpViewModelSelector(state).hiddenClearedCount

export const mapGaugeItemsSelector = (state: IState): MapGaugeItem[] =>
  mapHpViewModelSelector(state).items
