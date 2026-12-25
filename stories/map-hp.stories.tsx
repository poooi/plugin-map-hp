import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import {
  createActiveMapsState,
  createAllClearedState,
  createEdgeCasesState,
  createEmptyState,
} from '../preview/fixtures'
import { getEnvironment } from '../preview/scenario'
import { MapHpApp } from '../src/views'

const meta = {
  title: 'Map HP',
  component: MapHpApp,
  parameters: {
    mapHp: {
      dimensions: { width: 420, height: 640 },
    },
  },
} satisfies Meta<typeof MapHpApp>

export default meta
type Story = StoryObj<typeof meta>

export const DefaultPane: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('59-1')).toBeVisible()
    await expect(canvas.getByText('59-2')).toBeVisible()
    await expect(canvas.getByText('TP')).toBeVisible()
    await expect(canvas.getAllByText('P2')).toHaveLength(2)
    await expect(canvas.getByText('1-5')).toBeVisible()
    await expect(canvas.getByText('7-3')).toBeVisible()
    await expect(canvas.queryByText('1-6')).toBeNull()
    await expect(canvas.queryByText('7-2')).toBeNull()
    await expect(canvas.queryByText('1-4')).toBeNull()
    await expect(canvas.getAllByRole('progressbar').length).toBeGreaterThan(0)
  },
}

export const LightThemeWide: Story = {
  parameters: {
    mapHp: {
      dimensions: { width: 760, height: 640 },
      theme: 'light',
      state: createActiveMapsState(),
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('59-2')).toBeVisible()
    await expect(canvas.getByText('7-5')).toBeVisible()
  },
}

export const ClearedEoToggle: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const toggle = canvas.getByRole('checkbox', {
      name: 'Show cleared EO map',
    })
    await expect(canvas.queryByText('1-6')).toBeNull()
    await expect(canvas.queryByText('7-2')).toBeNull()

    await userEvent.click(toggle)
    await expect(canvas.getByText('1-6')).toBeVisible()
    await expect(canvas.getByText('7-2')).toBeVisible()
    await expect(canvas.queryByText('1-4')).toBeNull()
    await expect(getEnvironment().configCalls).toContainEqual([
      'plugin.maphp.clearedVisible',
      true,
    ])

    await userEvent.click(toggle)
    await waitFor(() => expect(canvas.queryByText('1-6')).toBeNull())
  },
}

export const ThresholdConfiguration: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const trigger = canvas.getByRole('button', {
      name: 'Set threshold for 59-1',
    })
    // Verify second click toggles popover closed cleanly (target the icon child
    // because storybook/test userEvent dispatches untrusted clicks, which
    // Blueprint's Popover ignores on .bp6-button per palantir/blueprint#5775).
    await userEvent.click(trigger)
    const body = within(document.body)
    await body.findByLabelText('Threshold')
    await userEvent.click(trigger.querySelector('.bp6-icon') ?? trigger)
    await waitFor(() => expect(body.queryByLabelText('Threshold')).toBeNull())

    await userEvent.click(trigger)
    const input = await body.findByLabelText('Threshold')
    await userEvent.clear(input)
    await userEvent.type(input, '300')
    await userEvent.click(body.getByRole('button', { name: 'Save' }))

    await waitFor(() =>
      expect(getEnvironment().configCalls).toContainEqual([
        'plugin.maphp.limits.591',
        300,
      ]),
    )
    await expect(canvas.getByText('Threshold 300')).toBeVisible()

    // Reopen and clear threshold back to 0
    await userEvent.click(trigger)
    await body.findByLabelText('Threshold')
    await userEvent.click(body.getByRole('button', { name: 'Clear' }))

    await waitFor(() =>
      expect(getEnvironment().configCalls).toContainEqual([
        'plugin.maphp.limits.591',
        0,
      ]),
    )
  },
}

export const GameResponseEvents: Story = {
  parameters: {
    mapHp: {
      dimensions: { width: 420, height: 640 },
      state: createActiveMapsState({
        limits: { 591: 0, 592: 600, 593: 1000 },
      }),
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const env = getEnvironment()
    const eventTime = Date.UTC(2026, 11, 25, 6, 0, 0)

    window.dispatchEvent(
      new CustomEvent('game.response', {
        detail: {
          path: '/kcsapi/api_get_member/mapinfo',
          time: eventTime,
          body: {
            api_map_info: [
              {
                api_id: 591,
                api_eventmap: { api_now_maphp: 520, api_max_maphp: 800 },
              },
              {
                api_id: 592,
                api_eventmap: { api_now_maphp: 480, api_max_maphp: 2400 },
              },
              {
                api_id: 593,
                api_eventmap: { api_now_maphp: 0, api_max_maphp: 3200 },
              },
            ],
          },
        },
      }),
    )

    await waitFor(() => expect(canvas.getByText(/Last update/)).toBeVisible())
    await expect(env.toastCalls).toHaveLength(1)
    await expect(env.toastCalls[0][0]).toContain('59-2')

    window.dispatchEvent(
      new CustomEvent('game.response', {
        detail: {
          path: '/kcsapi/api_port/port',
          time: eventTime + 1000,
          body: { api_event_object: { api_m_flag2: 1 } },
        },
      }),
    )
    window.dispatchEvent(
      new CustomEvent('game.response', {
        detail: {
          path: '/kcsapi/api_req_combined_battle/battleresult',
          time: eventTime + 2000,
          body: { api_m2: 1 },
        },
      }),
    )
    window.dispatchEvent(
      new CustomEvent('game.response', {
        detail: {
          path: '/kcsapi/api_req_map/next',
          time: eventTime + 3000,
          body: { api_destruction_battle: { api_m2: 1 } },
        },
      }),
    )

    await waitFor(() => expect(env.successCalls).toHaveLength(3))
    await expect(env.toastCalls).toHaveLength(4)
  },
}

export const EmptyState: Story = {
  parameters: {
    mapHp: {
      dimensions: { width: 420, height: 480 },
      state: createEmptyState(),
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      canvas.getByText('Click Sortie to get information'),
    ).toBeVisible()
  },
}

export const AllClearedState: Story = {
  parameters: {
    mapHp: {
      dimensions: { width: 420, height: 480 },
      state: createAllClearedState(),
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('No map gauges to display')).toBeVisible()
    await userEvent.click(
      canvas.getByRole('button', { name: 'Show cleared EO map' }),
    )
    await expect(canvas.getByText('1-5')).toBeVisible()
    await expect(canvas.getByText('7-2')).toBeVisible()
  },
}

export const EdgeCases: Story = {
  parameters: {
    mapHp: {
      dimensions: { width: 420, height: 520 },
      state: createEdgeCasesState(),
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('0 / 3200')).toBeVisible()
    await expect(canvas.getAllByText('???')).toHaveLength(2)
    await expect(canvas.getByText('—')).toBeVisible()
    await expect(canvas.getByText('150 / 1000')).toBeVisible()

    const unknownCard = canvasElement.querySelector('[data-map-id="594"]')
    const unknownBar = unknownCard?.querySelector('[role="progressbar"]')
    await expect(unknownBar?.getAttribute('aria-valuenow')).toBeNull()
    await expect(unknownBar?.getAttribute('aria-valuemin')).toBeNull()
    await expect(unknownBar?.getAttribute('aria-valuemax')).toBeNull()
    await expect(unknownBar?.getAttribute('aria-valuetext')).toBe('Unknown')
  },
}

export const LocaleJapanese: Story = {
  parameters: {
    mapHp: {
      language: 'ja-JP',
      state: createActiveMapsState(),
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('攻略完了のマップを表示します')).toBeVisible()
  },
}

export const LocaleSimplifiedChinese: Story = {
  parameters: {
    mapHp: {
      language: 'zh-CN',
      state: createActiveMapsState(),
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('显示已攻略 EX 图')).toBeVisible()
  },
}

export const LocaleTraditionalChinese: Story = {
  parameters: {
    mapHp: {
      language: 'zh-TW',
      state: createActiveMapsState(),
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('顯示已攻略 EX 圖')).toBeVisible()
  },
}

export const LocaleKorean: Story = {
  parameters: {
    mapHp: {
      language: 'ko-KR',
      state: createActiveMapsState(),
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('공략 완료된 EO 해역 표시')).toBeVisible()
  },
}
