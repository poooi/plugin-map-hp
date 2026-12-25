export type MapType = 'Event' | 'Extra' | 'SP Normal' | 'Normal'

export type HpStyle = 'red' | 'orange' | 'yellow' | 'green'

export type EventRankKey = '丁' | '丙' | '乙' | '甲'

export type DebuffContext = 'port' | 'battleresult' | 'airdefense'

export interface MapGaugeItem {
  id: number
  code: string
  name: string
  mapType: MapType
  isEvent: boolean
  isCleared: boolean
  now: number
  max: number
  percent: number
  hpStyle: HpStyle
  rankKey?: EventRankKey
  gaugeNum?: number
  isTransport: boolean
  canSetThreshold: boolean
  limit: number
  limitPercent: number
  isBelowThreshold: boolean
}

export interface GameResponsePayload {
  method?: string
  path?: string
  body?: Record<string, any>
  postBody?: Record<string, any>
  time?: number
}

export interface TriggeredThreshold {
  id: number
  code: string
  now: number
  limit: number
}
