import { Button, NonIdealState } from '@blueprintjs/core'
import React, {
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { useSelector } from 'react-redux'
import styled from 'styled-components'
import { WindowEnv } from 'views/components/etc/window-env'

import {
  checkDebuffFlag,
  findTriggeredThresholds,
  isMapUpdatePath,
} from '../events'
import { clearedVisibleSelector, mapHpViewModelSelector } from '../selectors'
import { Header } from './components/header'
import { MapCard } from './components/map-card'
import { scrollbarStyle } from './styles'

const RootContainer = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;
  width: 100%;
  min-height: 0;
  overflow: hidden;
  font-size: 13px;
  line-height: 1.4;
  background-color: var(
    --poi-background-color,
    ${(props) =>
      props.theme.variant === 'light'
        ? props.theme.LIGHT_GRAY5
        : props.theme.DARK_GRAY2}
  );
  color: ${(props) =>
    props.theme.variant === 'light'
      ? props.theme.DARK_GRAY1
      : props.theme.LIGHT_GRAY5};
`

const ScrollBody = styled.div`
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  ${scrollbarStyle}
`

const MapList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
`

const EmptyWrap = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 180px;
  height: 100%;
  padding: 24px 16px;
`

const setConfig = (path: string, value: unknown): void => {
  window.config?.set?.(path, value)
}

export const MapHpApp: React.FC = () => {
  const { t } = useTranslation('poi-plugin-map-hp')
  const env = useContext(WindowEnv)

  const clearedVisible = useSelector(clearedVisibleSelector)
  const { hasLoadedMaps, hiddenClearedCount, items } = useSelector(
    mapHpViewModelSelector,
  )

  const [lastUpdate, setLastUpdate] = useState(0)
  const tRef = useRef(t)
  tRef.current = t

  useEffect(() => {
    const handleResponse = (event: Event) => {
      const customEvent = event as CustomEvent<GameResponseDetail>
      const detail = customEvent?.detail
      if (!detail || typeof detail !== 'object') {
        return
      }
      const translate = tRef.current

      if (isMapUpdatePath(detail.path)) {
        const time =
          typeof detail.time === 'number' &&
          Number.isFinite(detail.time) &&
          detail.time > 0
            ? detail.time
            : Date.now()
        setLastUpdate(time)
      }

      const debuffFlag = checkDebuffFlag(detail)
      if (debuffFlag !== null) {
        const message = translate('debuffMessage', { context: debuffFlag })
        if (typeof window.success === 'function') {
          window.success(message)
        }
        if (typeof window.toast === 'function') {
          window.toast(message, {
            type: 'success',
            title: translate('Map debuff'),
          })
        }
        return
      }

      if (detail.path === '/kcsapi/api_get_member/mapinfo') {
        const limits = window.config?.get?.('plugin.maphp.limits', {})
        const triggered = findTriggeredThresholds(
          detail.body?.api_map_info,
          limits,
        )
        if (typeof window.toast === 'function') {
          for (const match of triggered) {
            window.toast(
              translate(
                'Map HP for {{map}} below threshold, please pay attention',
                { map: match.code },
              ),
              {
                type: 'warning',
                title: translate('Last dance'),
              },
            )
          }
        }
      }
    }

    // poi always dispatches `game.response` on the main renderer `window`,
    // even when a plugin is rendered into a pop-out window via WindowEnv portal.
    window.addEventListener('game.response', handleResponse)
    return () => {
      window.removeEventListener('game.response', handleResponse)
    }
  }, [])

  const handleToggleClearedVisible = useCallback(() => {
    setConfig('plugin.maphp.clearedVisible', !clearedVisible)
  }, [clearedVisible])

  const handleShowCleared = useCallback(() => {
    setConfig('plugin.maphp.clearedVisible', true)
  }, [])

  const handleSaveLimit = useCallback((mapId: number, value: number) => {
    setConfig(`plugin.maphp.limits.${mapId}`, value)
  }, [])

  // Portals (e.g. Popover) must mount inside the window where the plugin renders.
  const portalContainer = env?.window?.document?.body ?? null

  return (
    <RootContainer id="map-hp" className="map-hp">
      <Header
        clearedVisible={clearedVisible}
        lastUpdate={lastUpdate}
        onToggleClearedVisible={handleToggleClearedVisible}
      />
      <ScrollBody>
        {!hasLoadedMaps ? (
          <EmptyWrap>
            <NonIdealState
              icon="map"
              title={t('Map HP')}
              description={t('Click Sortie to get information')}
            />
          </EmptyWrap>
        ) : items.length === 0 ? (
          <EmptyWrap>
            <NonIdealState
              icon="tick-circle"
              title={t('No map gauges to display')}
              action={
                hiddenClearedCount > 0 ? (
                  <Button onClick={handleShowCleared}>
                    {t('Show cleared EO map')}
                  </Button>
                ) : undefined
              }
            />
          </EmptyWrap>
        ) : (
          <MapList>
            {items.map((item) => (
              <MapCard
                key={item.id}
                item={item}
                portalContainer={portalContainer}
                onSaveLimit={handleSaveLimit}
              />
            ))}
          </MapList>
        )}
      </ScrollBody>
    </RootContainer>
  )
}

export const reactClass = MapHpApp

export default MapHpApp
