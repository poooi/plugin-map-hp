import { describe, expect, it, vi } from 'vitest'

vi.mock('views/utils/selectors', async () => {
  const { poiSelectors } = await import('./helpers/host')
  return poiSelectors
})

import {
  createActiveMapsState,
  createAllClearedState,
  createEdgeCasesState,
  createEmptyState,
} from '../preview/fixtures'
import {
  hasLoadedMapsSelector,
  hiddenClearedCountSelector,
  mapGaugeItemsSelector,
  mapLimitsSelector,
} from '../src/selectors'

describe('map HP selectors', () => {
  it('filters visibility rules and sorts Event maps first', () => {
    const state = createActiveMapsState({ clearedVisible: false })
    expect(hasLoadedMapsSelector(state)).toBe(true)

    const items = mapGaugeItemsSelector(state)
    const codes = items.map((item) => item.code)
    // Event maps first (59-1, 59-2, 59-3), then active EO/SP Normal/Normal
    expect(codes).toEqual([
      '59-1',
      '59-2',
      '59-3',
      '1-5',
      '2-5',
      '5-3',
      '7-3',
      '7-4',
      '7-5',
    ])

    // Hidden cleared EO/SP Normal maps: 1-6 and 7-2
    expect(hiddenClearedCountSelector(state)).toBe(2)

    // Map 59-1 is TP gauge
    expect(items[0].isTransport).toBe(true)
    expect(items[0].rankKey).toBe('甲')

    // Map 59-2 is below threshold (480 <= 600)
    expect(items[1].isBelowThreshold).toBe(true)
    expect(items[1].gaugeNum).toBe(2)
    expect(items[1].limitPercent).toBe(25)

    // Map 59-3 falls back to const $maps.api_max_maphp
    expect(items[2].now).toBe(0)
    expect(items[2].max).toBe(3200)
    expect(items[2].isCleared).toBe(true)
  })

  it('reveals cleared EO and SP Normal maps when clearedVisible is true, while keeping cleared Normal hidden', () => {
    const state = createActiveMapsState({ clearedVisible: true })
    const codes = mapGaugeItemsSelector(state).map((item) => item.code)
    expect(codes).toContain('1-6')
    expect(codes).toContain('7-2')
    expect(codes).not.toContain('1-4')
    expect(hiddenClearedCountSelector(state)).toBe(0)
  })

  it('handles empty and all-cleared states cleanly', () => {
    const empty = createEmptyState()
    expect(hasLoadedMapsSelector(empty)).toBe(false)
    expect(mapGaugeItemsSelector(empty)).toEqual([])

    const cleared = createAllClearedState()
    expect(hasLoadedMapsSelector(cleared)).toBe(true)
    expect(mapGaugeItemsSelector(cleared)).toEqual([])
    expect(hiddenClearedCountSelector(cleared)).toBe(3)
  })

  it('supports legacy array info.maps, missing names, and zero max HP without NaN', () => {
    const state = createEdgeCasesState()
    const items = mapGaugeItemsSelector(state)
    expect(items).toHaveLength(3)

    expect(items[0].code).toBe('59-3')
    expect(items[0].max).toBe(3200)

    expect(items[1].code).toBe('59-4')
    expect(items[1].name).toBe('???')
    expect(items[1].max).toBe(0)
    expect(items[1].percent).toBe(0)
    expect(items[1].limitPercent).toBe(0)

    expect(items[2].code).toBe('59-5')
    expect(items[2].isBelowThreshold).toBe(true)
  })

  it('preserves result reference equality for unrelated state changes', () => {
    const state = createActiveMapsState()
    const first = mapGaugeItemsSelector(state)
    const firstLimits = mapLimitsSelector(state)
    const next = {
      ...state,
      config: { ...state.config, poi: { layout: 'horizontal' } },
      unrelated: Date.now(),
    }
    expect(mapLimitsSelector(next as any)).toBe(firstLimits)
    expect(mapGaugeItemsSelector(next as any)).toBe(first)
  })

  it('reads sparse arrays produced by lodash numeric config paths', () => {
    const sparseLimits: number[] = []
    sparseLimits[591] = 250
    const state = createActiveMapsState()
    state.config.plugin.maphp.limits = sparseLimits
    const items = mapGaugeItemsSelector(state)
    const map591 = items.find((item) => item.id === 591)
    expect(map591?.limit).toBe(250)
    expect(map591?.limitPercent).toBe(31)
  })

  it('prefers nested api_eventmap gauge metadata over stale top-level fields', () => {
    const state = createActiveMapsState()
    const maps = state.info!.maps as Record<string, any>
    maps[591] = {
      ...maps[591],
      api_gauge_num: 1,
      api_gauge_type: 3,
      api_eventmap: {
        ...maps[591].api_eventmap,
        api_gauge_num: 2,
        api_gauge_type: 2,
      },
    }
    const map591 = mapGaugeItemsSelector(state).find((item) => item.id === 591)
    expect(map591?.gaugeNum).toBe(2)
    expect(map591?.isTransport).toBe(false)
  })

  it('preserves object identity for unchanged sibling items when one map updates', () => {
    const state = createActiveMapsState()
    const first = mapGaugeItemsSelector(state)
    const prevMaps = state.info!.maps as Record<string, any>
    const updatedState = {
      ...state,
      info: {
        maps: {
          ...prevMaps,
          591: {
            ...prevMaps[591],
            api_eventmap: {
              ...prevMaps[591].api_eventmap,
              api_now_maphp: 400,
            },
          },
        },
      },
    }
    const second = mapGaugeItemsSelector(updatedState)
    expect(second).not.toBe(first)
    expect(second[0].id).toBe(591)
    expect(second[0]).not.toBe(first[0])
    expect(second[0].now).toBe(400)
    for (let i = 1; i < first.length; i += 1) {
      expect(second[i]).toBe(first[i])
    }
  })

  it('invalidates item reference when rankKey, gaugeNum, isTransport, limit, or isBelowThreshold changes', () => {
    const base = createActiveMapsState()
    const baseMaps = base.info!.maps as Record<string, any>
    const get591 = (state: any) =>
      mapGaugeItemsSelector(state).find((item) => item.id === 591)!

    const v0 = get591(base)

    const withRank = {
      ...base,
      info: {
        maps: {
          ...baseMaps,
          591: {
            ...baseMaps[591],
            api_eventmap: { ...baseMaps[591].api_eventmap, api_selected_rank: 3 },
          },
        },
      },
    }
    const v1 = get591(withRank)
    expect(v1).not.toBe(v0)
    expect(v1.rankKey).toBe('乙')

    const withGauge = {
      ...withRank,
      info: {
        maps: {
          ...withRank.info.maps,
          591: {
            ...withRank.info.maps[591],
            api_eventmap: {
              ...withRank.info.maps[591].api_eventmap,
              api_gauge_num: 2,
              api_gauge_type: 2,
            },
          },
        },
      },
    }
    const v2 = get591(withGauge)
    expect(v2).not.toBe(v1)
    expect(v2.gaugeNum).toBe(2)
    expect(v2.isTransport).toBe(false)

    const withLimit = {
      ...withGauge,
      config: {
        plugin: { maphp: { clearedVisible: false, limits: { 591: 600 } } },
      },
    }
    const v3 = get591(withLimit)
    expect(v3).not.toBe(v2)
    expect(v3.limit).toBe(600)
    expect(v3.isBelowThreshold).toBe(true)
  })

  it('reports loaded maps with zero gauges when only non-gauge uncleared maps exist', () => {
    const state = {
      const: { $maps: {} },
      info: { maps: { 11: { api_id: 11, api_cleared: 0 } } },
      config: { plugin: { maphp: { clearedVisible: false, limits: {} } } },
    }
    expect(hasLoadedMapsSelector(state)).toBe(true)
    expect(mapGaugeItemsSelector(state)).toEqual([])
    expect(hiddenClearedCountSelector(state)).toBe(0)
  })
})
