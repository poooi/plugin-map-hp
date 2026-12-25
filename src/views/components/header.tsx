import { Switch } from '@blueprintjs/core'
import React, { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import styled from 'styled-components'

import { formatTimestamp } from '../../utils'
import { hexToRgba, poiSurface } from '../styles'

const HeaderBar = styled.header`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px 12px;
  padding: 8px 12px;
  flex-shrink: 0;
  position: sticky;
  top: 0;
  z-index: 2;
  border-bottom: 1px solid
    ${(props) =>
      props.theme.variant === 'light'
        ? props.theme.LIGHT_GRAY1
        : hexToRgba(props.theme.GRAY1, 0.35)};
  ${(props) =>
    poiSurface(
      props.theme.variant === 'light'
        ? props.theme.LIGHT_GRAY5
        : props.theme.DARK_GRAY2,
    )}
`

const SwitchWrap = styled.div`
  display: flex;
  align-items: center;

  label {
    margin: 0;
    white-space: nowrap;
  }
`

const Timestamp = styled.div`
  color: ${(props) =>
    props.theme.variant === 'light' ? props.theme.GRAY1 : props.theme.GRAY4};
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  margin-inline-start: auto;
`

export interface HeaderProps {
  clearedVisible: boolean
  lastUpdate: number
  onToggleClearedVisible: () => void
}

export const Header: React.FC<HeaderProps> = React.memo(
  ({ clearedVisible, lastUpdate, onToggleClearedVisible }) => {
    const { t, i18n } = useTranslation('poi-plugin-map-hp')

    const formatted = useMemo(() => {
      if (lastUpdate <= 0) return null
      return {
        dateTime: new Date(lastUpdate).toISOString(),
        label: formatTimestamp(lastUpdate, i18n.language),
      }
    }, [lastUpdate, i18n.language])

    return (
      <HeaderBar className="header">
        <SwitchWrap>
          <Switch
            checked={clearedVisible}
            label={t('Show cleared EO map')}
            onChange={onToggleClearedVisible}
          />
        </SwitchWrap>
        {formatted && (
          <Timestamp className="timestamp">
            {t('Last update')}{' '}
            <time dateTime={formatted.dateTime}>{formatted.label}</time>
          </Timestamp>
        )}
      </HeaderBar>
    )
  },
)

Header.displayName = 'Header'
