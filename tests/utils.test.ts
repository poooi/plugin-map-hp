import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  checkDebuffFlag,
  findTriggeredThresholds,
  isMapUpdatePath,
} from '../src/events'
import {
  clampPercent,
  clearTimestampCache,
  formatMapCode,
  formatTimestamp,
  getConfigValue,
  getHpStyle,
  getMapType,
} from '../src/utils'
import { hexToRgba } from '../src/views/styles'

afterEach(() => {
  clearTimestampCache()
  vi.restoreAllMocks()
})

describe('map classification and formatting utilities', () => {
  it('classifies Event, Extra, SP Normal, and Normal maps', () => {
    expect(getMapType(591)).toBe('Event')
    expect(getMapType(201)).toBe('Event')
    expect(getMapType(15)).toBe('Extra')
    expect(getMapType(16)).toBe('Extra')
    expect(getMapType(75)).toBe('Extra')
    expect(getMapType(72)).toBe('SP Normal')
    expect(getMapType(73)).toBe('SP Normal')
    expect(getMapType(74)).toBe('SP Normal')
    expect(getMapType(14)).toBe('Normal')
    expect(getMapType(53)).toBe('Normal')
  })

  it('formats map codes', () => {
    expect(formatMapCode(15)).toBe('1-5')
    expect(formatMapCode(74)).toBe('7-4')
    expect(formatMapCode(592)).toBe('59-2')
  })

  it('matches poi HP color thresholds', () => {
    expect(getHpStyle(0)).toBe('red')
    expect(getHpStyle(25)).toBe('red')
    expect(getHpStyle(26)).toBe('orange')
    expect(getHpStyle(50)).toBe('orange')
    expect(getHpStyle(51)).toBe('yellow')
    expect(getHpStyle(75)).toBe('yellow')
    expect(getHpStyle(76)).toBe('green')
    expect(getHpStyle(100)).toBe('green')
  })

  it('clamps percent values safely', () => {
    expect(clampPercent(Number.NaN)).toBe(0)
    expect(clampPercent(Number.POSITIVE_INFINITY)).toBe(0)
    expect(clampPercent(-12)).toBe(0)
    expect(clampPercent(49.9)).toBe(49)
    expect(clampPercent(150)).toBe(100)
  })

  it('falls back to Date#toString when Intl.DateTimeFormat throws RangeError', () => {
    const time = Date.UTC(2026, 11, 25, 6, 0, 0)
    clearTimestampCache()
    vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(function () {
      throw new RangeError('Invalid timezone')
    } as unknown as typeof Intl.DateTimeFormat)
    expect(formatTimestamp(time, 'en-US')).toBe(new Date(time).toString())
  })

  it('caches Intl.DateTimeFormat instances per locale', () => {
    const time = Date.UTC(2026, 11, 25, 6, 0, 0)
    clearTimestampCache()
    const spy = vi.spyOn(Intl, 'DateTimeFormat')
    const first = formatTimestamp(time, 'en-US')
    const second = formatTimestamp(time + 1000, 'en-US')
    expect(first).toBeTruthy()
    expect(second).toBeTruthy()
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('converts hex colors to rgba without polished', () => {
    expect(hexToRgba('#abc', 0.5)).toBe('rgba(170, 187, 204, 0.5)')
    expect(hexToRgba('#5f6b7c', 0.35)).toBe('rgba(95, 107, 124, 0.35)')
    expect(hexToRgba('#000000', 2)).toBe('rgba(0, 0, 0, 1)')
    expect(hexToRgba('#000000', -1)).toBe('rgba(0, 0, 0, 0)')
    expect(hexToRgba('var(--poi-red)', 0.5)).toBe('var(--poi-red)')
  })

  it('reads nested and flat dotted config values safely', () => {
    expect(getConfigValue({ plugin: { maphp: { clearedVisible: true } } }, 'plugin.maphp.clearedVisible', false)).toBe(true)
    expect(getConfigValue({ 'plugin.maphp.clearedVisible': true }, 'plugin.maphp.clearedVisible', false)).toBe(true)
    expect(getConfigValue(null, 'plugin.maphp.clearedVisible', false)).toBe(false)
    expect(getConfigValue({ plugin: null }, 'plugin.maphp.clearedVisible', true)).toBe(true)
  })
})

describe('game.response helpers', () => {
  it('recognizes map update paths', () => {
    expect(isMapUpdatePath('/kcsapi/api_get_member/mapinfo')).toBe(true)
    expect(isMapUpdatePath('/kcsapi/api_req_map/select_eventmap_rank')).toBe(true)
    expect(isMapUpdatePath('/kcsapi/api_req_map/start')).toBe(true)
    expect(isMapUpdatePath('/kcsapi/api_port/port')).toBe(false)
    expect(isMapUpdatePath(undefined)).toBe(false)
  })

  it('detects port, battleresult, and airdefense debuff flags', () => {
    expect(
      checkDebuffFlag({
        path: '/kcsapi/api_port/port',
        body: { api_event_object: { api_m_flag2: 1 } },
      }),
    ).toBe('port')
    expect(
      checkDebuffFlag({
        path: '/kcsapi/api_req_combined_battle/battleresult',
        body: { api_m2: 1 },
      }),
    ).toBe('battleresult')
    expect(
      checkDebuffFlag({
        path: '/kcsapi/api_req_map/next',
        body: { api_destruction_battle: { api_m2: 1 } },
      }),
    ).toBe('airdefense')
    expect(
      checkDebuffFlag({
        path: '/kcsapi/api_req_map/start',
        body: { api_destruction_battle: { api_m2: 1 } },
      }),
    ).toBe('airdefense')
    expect(checkDebuffFlag({ path: '/kcsapi/api_port/port', body: {} })).toBeNull()
    expect(checkDebuffFlag(undefined)).toBeNull()
  })

  it('triggers threshold alerts only for positive limits and positive remaining HP', () => {
    const mapInfo = [
      { api_id: 593, api_eventmap: { api_now_maphp: 0, api_max_maphp: 3200 } },
      { api_id: 592, api_eventmap: { api_now_maphp: 600, api_max_maphp: 2400 } },
      { api_id: 591, api_eventmap: { api_now_maphp: 520, api_max_maphp: 800 } },
      null,
      { api_id: 594 },
    ]
    const limits = {
      591: 0, // cleared threshold must not trigger
      592: 600, // equal limit should trigger
      593: 1000, // cleared event map (now = 0) must not trigger
      594: 200, // missing eventmap
      bad: 100, // invalid id
    }
    expect(findTriggeredThresholds(mapInfo, limits)).toEqual([
      { id: 592, code: '59-2', now: 600, limit: 600 },
    ])
    expect(findTriggeredThresholds(null, limits)).toEqual([])
    expect(findTriggeredThresholds(mapInfo, null)).toEqual([])
  })
})
