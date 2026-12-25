import type { EventRankKey, HpStyle, MapType } from './types'

export const MAP_RANKS: Record<number, EventRankKey> = {
  1: '丁',
  2: '丙',
  3: '乙',
  4: '甲',
}

export const SP_NORMAL_MAP_IDS = new Set([72, 73, 74])

export const getMapType = (id: number): MapType => {
  if (id > 200) {
    return 'Event'
  }
  if (id % 10 > 4) {
    return 'Extra'
  }
  if (SP_NORMAL_MAP_IDS.has(id)) {
    // Monthly renewed normal maps with HP gauges (7-2, 7-3, 7-4)
    return 'SP Normal'
  }
  return 'Normal'
}

export const formatMapCode = (id: number): string =>
  `${Math.floor(id / 10)}-${id % 10}`

// Mirrors poi's `getHpStyle` in views/utils/game-utils.ts without importing
// host utility internals directly.
export const getHpStyle = (percent: number): HpStyle => {
  if (percent <= 25) return 'red'
  if (percent <= 50) return 'orange'
  if (percent <= 75) return 'yellow'
  return 'green'
}

export const clampPercent = (value: number): number => {
  if (!Number.isFinite(value)) return 0
  return Math.min(100, Math.max(0, Math.floor(value)))
}

export const normalizePositiveNumber = (value: unknown): number => {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return value
  }
  return 0
}

export const normalizePositiveInt = (value: unknown): number | undefined => {
  if (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    Number.isFinite(value) &&
    value > 0
  ) {
    return value
  }
  return undefined
}

// Timezone lookup can throw RangeError in some Electron environments
// (poooi/poi#2072), so fall back to Date.prototype.toString().
// Cache successful Intl.DateTimeFormat instances per locale to avoid
// re-constructing formatters on every render.
const dateTimeFormatters = new Map<string, Intl.DateTimeFormat>()

export const formatTimestamp = (time: number, locale?: string): string => {
  const date = new Date(time)
  const key = locale || ''
  try {
    let formatter = dateTimeFormatters.get(key)
    if (!formatter) {
      const candidate = new Intl.DateTimeFormat(locale || undefined, {
        dateStyle: 'short',
        timeStyle: 'medium',
      })
      if (!candidate.resolvedOptions().timeZone) {
        return date.toString()
      }
      formatter = candidate
      dateTimeFormatters.set(key, formatter)
    }
    return formatter.format(date)
  } catch {
    // Fall through to plain toString().
  }
  return date.toString()
}

export const clearTimestampCache = (): void => {
  dateTimeFormatters.clear()
}

export const getConfigValue = <T>(
  configObj: unknown,
  path: string,
  fallback: T,
): T => {
  if (configObj == null || typeof configObj !== 'object') {
    return fallback
  }
  const record = configObj as Record<string, unknown>
  if (Object.hasOwn(record, path) && record[path] !== undefined) {
    return record[path] as T
  }
  const segments = path.split('.')
  let current: unknown = record
  for (const segment of segments) {
    if (current == null || typeof current !== 'object') {
      return fallback
    }
    const next = current as Record<string, unknown>
    if (!Object.hasOwn(next, segment)) {
      return fallback
    }
    current = next[segment]
  }
  return current === undefined ? fallback : (current as T)
}
