import type { APIMstMapinfo } from 'kcsapi/api_start2/getData/response'
import type { IState } from 'views/utils/selectors'

export interface FixtureOptions {
  clearedVisible?: boolean
  limits?: Record<string, number>
}

const makeConstMap = (
  id: number,
  name: string,
  maxMapHp: number | null,
  requiredDefeatCount: number | null,
): APIMstMapinfo => ({
  api_id: id,
  api_infotext: '',
  api_item: [],
  api_level: 1,
  api_maparea_id: Math.floor(id / 10),
  api_max_maphp: maxMapHp,
  api_name: name,
  api_no: id % 10,
  api_opetext: '',
  api_required_defeat_count: requiredDefeatCount,
  api_sally_flag: [1, 0],
})

export const createEmptyState = (options: FixtureOptions = {}): IState => ({
  const: { $maps: {} },
  info: { maps: {} },
  config: {
    plugin: {
      maphp: {
        clearedVisible: options.clearedVisible ?? false,
        limits: options.limits ?? {},
      },
    },
  },
})

const baseConstMaps: Record<number, APIMstMapinfo> = {
  14: makeConstMap(14, '南西諸島防衛線', null, 1),
  15: makeConstMap(15, '鎮守府近海', null, 4),
  16: makeConstMap(16, '鎮守府近海航路', null, 7),
  25: makeConstMap(25, '沖ノ島沖', null, 4),
  53: makeConstMap(53, 'サブ島沖海域', null, 5),
  72: makeConstMap(72, 'タウイタウイ泊地沖', null, 3),
  73: makeConstMap(73, 'ペナン島沖', null, 3),
  74: makeConstMap(74, '昭南本土航路', null, 4),
  75: makeConstMap(75, 'ジャワ島沖', null, 3),
  591: makeConstMap(591, '第百一号輸送作戦', 800, null),
  592: makeConstMap(592, 'バリクパパン沖海戦', 2400, null),
  593: makeConstMap(593, '龍巻作戦', 3200, null),
}

export const createActiveMapsState = (options: FixtureOptions = {}): IState => ({
  const: {
    $maps: baseConstMaps,
  },
  info: {
    maps: {
      14: { api_id: 14, api_cleared: 1, api_required_defeat_count: 1 },
      15: { api_id: 15, api_cleared: 0, api_defeat_count: 1, api_required_defeat_count: 4 },
      16: { api_id: 16, api_cleared: 1, api_required_defeat_count: 7 },
      25: { api_id: 25, api_cleared: 0, api_defeat_count: 3, api_required_defeat_count: 4 },
      53: { api_id: 53, api_cleared: 0, api_defeat_count: 2, api_required_defeat_count: 5 },
      72: { api_id: 72, api_cleared: 1, api_required_defeat_count: 3 },
      73: { api_id: 73, api_cleared: 0, api_defeat_count: 2, api_required_defeat_count: 3, api_gauge_num: 2 },
      74: { api_id: 74, api_cleared: 0, api_defeat_count: 0, api_required_defeat_count: 4 },
      75: { api_id: 75, api_cleared: 0, api_defeat_count: 1, api_required_defeat_count: 3, api_gauge_num: 3 },
      591: {
        api_id: 591,
        api_cleared: 0,
        api_gauge_num: 1,
        api_gauge_type: 3,
        api_eventmap: {
          api_selected_rank: 4,
          api_now_maphp: 520,
          api_max_maphp: 800,
          api_state: 1,
        },
      },
      592: {
        api_id: 592,
        api_cleared: 0,
        api_gauge_num: 2,
        api_gauge_type: 2,
        api_eventmap: {
          api_selected_rank: 3,
          api_now_maphp: 480,
          api_max_maphp: 2400,
          api_state: 1,
        },
      },
      // Cleared event map omitting api_now_maphp / api_max_maphp (post-2019 winter event)
      593: {
        api_id: 593,
        api_cleared: 1,
        api_gauge_num: 3,
        api_eventmap: {
          api_selected_rank: 4,
          api_state: 2,
        },
      },
    },
  },
  config: {
    plugin: {
      maphp: {
        clearedVisible: options.clearedVisible ?? false,
        limits: options.limits ?? { 592: 600 },
      },
    },
  },
})

export const createAllClearedState = (options: FixtureOptions = {}): IState => ({
  const: {
    $maps: {
      15: baseConstMaps[15],
      16: baseConstMaps[16],
      72: baseConstMaps[72],
    },
  },
  info: {
    maps: {
      15: { api_id: 15, api_cleared: 1, api_required_defeat_count: 4 },
      16: { api_id: 16, api_cleared: 1, api_required_defeat_count: 7 },
      72: { api_id: 72, api_cleared: 1, api_required_defeat_count: 3 },
    },
  },
  config: {
    plugin: {
      maphp: {
        clearedVisible: options.clearedVisible ?? false,
        limits: options.limits ?? {},
      },
    },
  },
})

export const createEdgeCasesState = (options: FixtureOptions = {}): IState => ({
  const: {
    $maps: {
      593: baseConstMaps[593],
    },
  },
  // Legacy array shape for info.maps
  info: {
    maps: [
      {
        api_id: 593,
        api_cleared: 1,
        api_eventmap: { api_selected_rank: 2, api_state: 2 },
      },
      {
        api_id: 594,
        api_cleared: 0,
        api_gauge_num: 2,
        api_gauge_type: 3,
        api_eventmap: {
          api_selected_rank: 1,
          api_now_maphp: 0,
          api_max_maphp: 0,
          api_state: 1,
        },
      },
      {
        api_id: 595,
        api_cleared: 0,
        api_eventmap: {
          api_selected_rank: 4,
          api_now_maphp: 150,
          api_max_maphp: 1000,
          api_state: 1,
        },
      },
    ],
  },
  config: {
    plugin: {
      maphp: {
        clearedVisible: options.clearedVisible ?? false,
        limits: options.limits ?? { 595: 300 },
      },
    },
  },
})
