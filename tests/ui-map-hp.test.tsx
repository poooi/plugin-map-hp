// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('views/utils/selectors', async () => {
  const { poiSelectors } = await import('./helpers/host')
  return poiSelectors
})

vi.mock('views/components/etc/window-env', () => ({
  WindowEnv: React.createContext({ window }),
}))

import type { IState } from 'views/utils/selectors'
import {
  createActiveMapsState,
  createAllClearedState,
  createEmptyState,
} from '../preview/fixtures'
import {
  createScenarioEnvironment,
  defaultTheme,
  Providers,
} from '../preview/scenario'
import { MapHpApp } from '../src/views'

afterEach(() => {
  cleanup()
})

const renderApp = (initialState: IState = createActiveMapsState()) => {
  const env = createScenarioEnvironment(initialState, 'en-US')
  const utils = render(
    <Providers environment={env} theme={defaultTheme}>
      <div style={{ height: 640, width: 420 }}>
        <MapHpApp />
      </div>
    </Providers>,
  )
  return { env, ...utils }
}

describe('MapHpApp jsdom integration', () => {
  it('renders active map gauges and hides cleared EO/Normal maps by default', () => {
    renderApp()
    expect(screen.getByText('59-1')).toBeTruthy()
    expect(screen.getByText('59-2')).toBeTruthy()
    expect(screen.getByText('1-5')).toBeTruthy()
    expect(screen.getByText('7-3')).toBeTruthy()
    expect(screen.queryByText('1-6')).toBeNull()
    expect(screen.queryByText('7-2')).toBeNull()
    expect(screen.queryByText('1-4')).toBeNull()
  })

  it('persists Show cleared EO map switch to window.config', () => {
    const { env } = renderApp()
    const toggle = screen.getByRole('checkbox', { name: 'Show cleared EO map' })
    fireEvent.click(toggle)
    expect(env.configCalls).toContainEqual(['plugin.maphp.clearedVisible', true])
    expect(screen.getByText('1-6')).toBeTruthy()
    expect(screen.getByText('7-2')).toBeTruthy()
  })

  it('shows empty state and all-cleared quick action', () => {
    const empty = renderApp(createEmptyState())
    expect(screen.getByText('Click Sortie to get information')).toBeTruthy()
    empty.unmount()

    const { env } = renderApp(createAllClearedState())
    expect(screen.getByText('No map gauges to display')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Show cleared EO map' }))
    expect(env.configCalls).toContainEqual(['plugin.maphp.clearedVisible', true])
    expect(screen.getByText('1-5')).toBeTruthy()
  })

  it('does not claim all maps are cleared when only uncleared non-gauge maps exist', () => {
    renderApp({
      const: { $maps: {} },
      info: { maps: { 11: { api_id: 11, api_cleared: 0 } } },
      config: { plugin: { maphp: { clearedVisible: false, limits: {} } } },
    })
    expect(screen.getByText('No map gauges to display')).toBeTruthy()
    expect(
      screen.queryByRole('button', { name: 'Show cleared EO map' }),
    ).toBeNull()
  })

  it('receives main-window game.response events even when rendered in a pop-out window context', () => {
    const popoutWindow = new EventTarget() as unknown as Window
    Object.assign(popoutWindow, { document: window.document })
    const env = createScenarioEnvironment(createActiveMapsState(), 'en-US')
    render(
      <Providers environment={{ ...env, windowObj: popoutWindow }} theme={defaultTheme}>
        <div style={{ height: 640, width: 420 }}>
          <MapHpApp />
        </div>
      </Providers>,
    )

    act(() => {
      window.dispatchEvent(
        new CustomEvent('game.response', {
          detail: {
            path: '/kcsapi/api_port/port',
            time: Date.UTC(2026, 11, 25, 6, 0, 0),
            body: { api_event_object: { api_m_flag2: 1 } },
          },
        }),
      )
    })

    expect(env.successCalls).toHaveLength(1)
    expect(env.toastCalls).toHaveLength(1)
  })

  it('closes pop-out threshold popovers on outside click, second toggle, card switch, and Escape in a separate document', async () => {
    const popoutDoc = document.implementation.createHTMLDocument('popout')
    const popoutRoot = popoutDoc.createElement('div')
    popoutDoc.body.appendChild(popoutRoot)
    const popoutWindow = new EventTarget() as unknown as Window
    Object.assign(popoutWindow, { document: popoutDoc })

    const env = createScenarioEnvironment(createActiveMapsState(), 'en-US')
    const { unmount } = render(
      <Providers environment={{ ...env, windowObj: popoutWindow }} theme={defaultTheme}>
        <div style={{ height: 640, width: 420 }}>
          <MapHpApp />
        </div>
      </Providers>,
      { container: popoutRoot, baseElement: popoutDoc.body },
    )

    const trigger591 = popoutDoc.body.querySelector<HTMLButtonElement>(
      'button[aria-label="Set threshold for 59-1"]',
    )!
    const trigger592 = popoutDoc.body.querySelector<HTMLButtonElement>(
      'button[aria-label="Set threshold for 59-2"]',
    )!
    expect(trigger591).toBeTruthy()
    expect(trigger592).toBeTruthy()

    const clickEl = (el: HTMLElement) => {
      const target = el.querySelector<HTMLElement>('span') ?? el
      act(() => {
        target.dispatchEvent(
          new MouseEvent('mousedown', { bubbles: true, cancelable: true }),
        )
        target.dispatchEvent(
          new MouseEvent('click', { bubbles: true, cancelable: true }),
        )
      })
    }

    // Open 59-1 popover into popoutDoc.body
    clickEl(trigger591)
    await waitFor(() =>
      expect(popoutDoc.body.querySelectorAll('input[id]').length).toBe(1),
    )

    // Clicking outside inside popoutDoc closes it
    const outsideEl = popoutDoc.createElement('div')
    popoutDoc.body.appendChild(outsideEl)
    act(() => {
      outsideEl.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    })
    await waitFor(() =>
      expect(popoutDoc.body.querySelectorAll('input[id]').length).toBe(0),
    )

    // Clicking trigger591 opens and a second click closes cleanly (no double-toggle)
    clickEl(trigger591)
    await waitFor(() =>
      expect(popoutDoc.body.querySelectorAll('input[id]').length).toBe(1),
    )
    clickEl(trigger591)
    await waitFor(() =>
      expect(popoutDoc.body.querySelectorAll('input[id]').length).toBe(0),
    )

    // Opening 59-1 then clicking 59-2 leaves only one popover open
    clickEl(trigger591)
    await waitFor(() =>
      expect(popoutDoc.body.querySelectorAll('input[id]').length).toBe(1),
    )
    clickEl(trigger592)
    await waitFor(() =>
      expect(popoutDoc.body.querySelectorAll('input[id]').length).toBe(1),
    )
    expect(trigger591.getAttribute('aria-expanded')).toBe('false')
    expect(trigger592.getAttribute('aria-expanded')).toBe('true')

    // Escape in popoutDoc closes the popover and restores focus to trigger592
    const focusSpy = vi.spyOn(trigger592, 'focus')
    act(() => {
      popoutDoc.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      )
    })
    await waitFor(() =>
      expect(popoutDoc.body.querySelectorAll('input[id]').length).toBe(0),
    )
    expect(focusSpy).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('persists threshold through full sparse-array save, JSON reload, warning, and clear lifecycle', async () => {
    const state = createActiveMapsState()
    delete state.config.plugin.maphp.limits
    const { env, unmount } = renderApp(state)

    const trigger = screen.getByRole('button', { name: 'Set threshold for 59-1' })
    fireEvent.click(trigger)
    const input = await screen.findByLabelText('Threshold')
    fireEvent.change(input, { target: { value: '600' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() =>
      expect(env.configCalls).toContainEqual(['plugin.maphp.limits.591', 600]),
    )
    expect(
      Array.isArray((env.store.getState() as IState).config.plugin.maphp.limits),
    ).toBe(true)
    expect(screen.getByText('Threshold 600')).toBeTruthy()

    // Reload from JSON-serialized config (matches poi restarting from config.cson)
    const reloadedState = JSON.parse(JSON.stringify(env.store.getState())) as IState
    unmount()
    const reloaded = renderApp(reloadedState)
    expect(screen.getByText('Threshold 600')).toBeTruthy()

    const reloadedCard = document.querySelector('[data-map-id="591"]')
    expect(reloadedCard?.getAttribute('data-warning')).toBe('true')

    // Reopen input -> prefilled with 600, clear -> 0 removes warning & marker
    const reloadedTrigger = screen.getByRole('button', {
      name: 'Set threshold for 59-1',
    })
    fireEvent.click(reloadedTrigger)
    const reloadedInput = (await screen.findByLabelText(
      'Threshold',
    )) as HTMLInputElement
    expect(reloadedInput.value).toBe('600')
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))

    await waitFor(() =>
      expect(reloaded.env.configCalls).toContainEqual([
        'plugin.maphp.limits.591',
        0,
      ]),
    )
    expect(screen.queryByText('Threshold 600')).toBeNull()
    expect(reloadedCard?.getAttribute('data-warning')).toBeNull()
  })

  it('updates Last update timestamp even when api_req_map/start also triggers airdefense debuff', () => {
    const { env } = renderApp()
    const eventTime = Date.UTC(2026, 11, 25, 8, 30, 0)

    act(() => {
      window.dispatchEvent(
        new CustomEvent('game.response', {
          detail: {
            path: '/kcsapi/api_req_map/start',
            time: eventTime,
            body: { api_destruction_battle: { api_m2: 1 } },
          },
        }),
      )
    })

    const timeEl = document.querySelector('time')
    expect(timeEl?.getAttribute('datetime')).toBe(
      new Date(eventTime).toISOString(),
    )
    expect(env.successCalls).toHaveLength(1)
    expect(env.toastCalls).toHaveLength(1)
  })

  it('saves and clears per-map threshold via popover', async () => {
    const { env } = renderApp()
    const trigger = screen.getByRole('button', { name: 'Set threshold for 59-1' })
    fireEvent.click(trigger)

    const input = await screen.findByLabelText('Threshold')
    fireEvent.change(input, { target: { value: '250' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() =>
      expect(env.configCalls).toContainEqual(['plugin.maphp.limits.591', 250]),
    )
    expect(screen.getByText('Threshold 250')).toBeTruthy()

    fireEvent.click(trigger)
    await screen.findByLabelText('Threshold')
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))

    await waitFor(() =>
      expect(env.configCalls).toContainEqual(['plugin.maphp.limits.591', 0]),
    )
  })

  it('handles game.response events and removes listener on unmount', () => {
    const { env, unmount } = renderApp(
      createActiveMapsState({ limits: { 591: 0, 592: 600, 593: 1000 } }),
    )
    const eventTime = Date.UTC(2026, 11, 25, 6, 0, 0)

    act(() => {
      window.dispatchEvent(
        new CustomEvent('game.response', {
          detail: {
            path: '/kcsapi/api_get_member/mapinfo',
            time: eventTime,
            body: {
              api_map_info: [
                { api_id: 591, api_eventmap: { api_now_maphp: 520, api_max_maphp: 800 } },
                { api_id: 592, api_eventmap: { api_now_maphp: 480, api_max_maphp: 2400 } },
                { api_id: 593, api_eventmap: { api_now_maphp: 0, api_max_maphp: 3200 } },
              ],
            },
          },
        }),
      )
    })

    expect(screen.getByText(/Last update/)).toBeTruthy()
    expect(env.toastCalls).toHaveLength(1)
    expect(env.toastCalls[0][0]).toContain('59-2')

    act(() => {
      window.dispatchEvent(
        new CustomEvent('game.response', {
          detail: {
            path: '/kcsapi/api_port/port',
            time: eventTime + 1000,
            body: { api_event_object: { api_m_flag2: 1 } },
          },
        }),
      )
    })
    expect(env.successCalls).toHaveLength(1)
    expect(env.toastCalls).toHaveLength(2)

    unmount()
    act(() => {
      window.dispatchEvent(
        new CustomEvent('game.response', {
          detail: {
            path: '/kcsapi/api_port/port',
            time: eventTime + 2000,
            body: { api_event_object: { api_m_flag2: 1 } },
          },
        }),
      )
    })
    expect(env.successCalls).toHaveLength(1)
  })
})
