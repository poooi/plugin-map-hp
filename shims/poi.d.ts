declare module 'views/components/etc/window-env' {
  import type { Context } from 'react'

  export const WindowEnv: Context<{ window: Window }>
}

declare module 'views/utils/selectors' {
  import type { APIMstMapinfo } from 'kcsapi/api_start2/getData/response'
  import type { Selector } from 'reselect'

  export interface Dictionary<T> {
    [index: string]: T
  }

  export interface IMapEventInfo {
    api_selected_rank?: number
    api_gauge_num?: number
    api_gauge_type?: number
    api_max_maphp?: number
    api_now_maphp?: number
    api_state?: number
    api_limit_flag?: number
  }

  export interface IMapInfo {
    api_id?: number
    api_cleared?: number
    api_defeat_count?: number
    api_required_defeat_count?: number | null
    api_max_maphp?: number | null
    api_gauge_num?: number
    api_gauge_type?: number
    api_gauge_type_e?: number
    api_eventmap?: IMapEventInfo
    api_name?: string
  }

  export interface IConstState {
    $maps?: Dictionary<APIMstMapinfo>
  }

  export interface IInfoState {
    maps?: Dictionary<IMapInfo> | IMapInfo[]
  }

  export interface IState {
    const?: IConstState
    info?: IInfoState
    config?: any
  }

  export const configSelector: Selector<IState, any, []>
  export const constSelector: Selector<IState, IConstState | undefined, []>
  export const stateSelector: Selector<IState, IState, []>
}
