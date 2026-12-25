import { Intent, Tag } from '@blueprintjs/core'
import React from 'react'
import { useTranslation } from 'react-i18next'
import styled from 'styled-components'

import type { HpStyle, MapGaugeItem, MapType } from '../../types'
import { controlSurface, hexToRgba, hpColorVar } from '../styles'
import { ThresholdPopover } from './threshold-popover'

const MAP_TYPE_INTENT: Record<MapType, Intent> = {
  Event: Intent.PRIMARY,
  Extra: Intent.WARNING,
  'SP Normal': Intent.SUCCESS,
  Normal: Intent.NONE,
}

const RANK_INTENT: Record<string, Intent> = {
  甲: Intent.WARNING,
  乙: Intent.PRIMARY,
  丙: Intent.SUCCESS,
  丁: Intent.NONE,
}

const Card = styled.section<{ $warning: boolean }>`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 6px;
  contain: layout style;
  border: 1px solid
    ${(props) => {
      if (props.$warning) {
        return props.theme.variant === 'light'
          ? hexToRgba(props.theme.ORANGE2, 0.75)
          : hexToRgba(props.theme.ORANGE3, 0.8)
      }
      return props.theme.variant === 'light'
        ? props.theme.LIGHT_GRAY2
        : hexToRgba(props.theme.GRAY1, 0.3)
    }};
  ${(props) =>
    controlSurface(
      'rest',
      props.theme.variant === 'light'
        ? props.theme.LIGHT_GRAY4
        : hexToRgba(props.theme.DARK_GRAY3, 0.55),
    )}
`

const TitleRow = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
`

const Code = styled.span`
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  flex-shrink: 0;
`

const MapName = styled.span`
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`

const BadgeTag = styled(Tag)`
  && {
    flex-shrink: 0;
  }
`

const GaugeRow = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
`

const HPValueWrap = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  min-width: 78px;
  flex-shrink: 0;
  font-variant-numeric: tabular-nums;
  line-height: 1.2;
`

const HPValue = styled.span`
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
`

// WCAG AA contrast-verified secondary & warning colors:
// - light warning: #9e4400 on #edeff2 = 5.55:1 (6.40:1 on white)
// - dark warning:  #f0a84b on #292f38 = 6.67:1
// - light muted:   GRAY1 (#5f6b7c) on #edeff2 = 4.70:1 (5.41:1 on white)
const LimitHint = styled.span<{ $warning: boolean }>`
  font-size: 11px;
  white-space: nowrap;
  color: ${(props) => {
    if (props.$warning) {
      return props.theme.variant === 'light' ? '#9e4400' : '#f0a84b'
    }
    return props.theme.variant === 'light'
      ? props.theme.GRAY1
      : props.theme.GRAY4
  }};
`

const HPBarContainer = styled.div`
  position: relative;
  flex: 1 1 auto;
  min-width: 80px;
  height: 14px;
`

const HPBarTrack = styled.div<{ $cleared: boolean }>`
  position: relative;
  width: 100%;
  height: 100%;
  transform: skewX(-15deg);
  border-radius: 2px;
  overflow: hidden;
  opacity: ${(props) => (props.$cleared ? 0.6 : 1)};
  background-color: ${(props) =>
    props.theme.variant === 'light'
      ? hexToRgba(props.theme.DARK_GRAY1, 0.12)
      : 'rgba(255, 255, 255, 0.1)'};
`

// Static CSS class per HpStyle (4 classes total) + GPU-composited scaleX
// via inline style avoids injecting up to 101 dynamic styled-components rules.
const HPBarFill = styled.div<{ $hpStyle: HpStyle }>`
  width: 100%;
  height: 100%;
  transform-origin: left center;
  background-color: ${(props) => hpColorVar(props.$hpStyle)};
  transition: transform 180ms ease-out, background-color 180ms ease-out;
`

// Kept outside HPBarTrack so the vertical overhang (-3px / 20px) is not clipped.
// Positioned via inline `left` so styled-components emits a single static class.
const HPIndicator = styled.div`
  position: absolute;
  top: -3px;
  width: 2px;
  height: 20px;
  transform: translateX(-1px) skewX(-15deg);
  background-color: ${(props) =>
    props.theme.variant === 'light'
      ? hexToRgba(props.theme.DARK_GRAY1, 0.85)
      : 'rgba(255, 255, 255, 0.9)'};
  box-shadow: 0 0 2px
    ${(props) =>
      props.theme.variant === 'light'
        ? 'rgba(255, 255, 255, 0.85)'
        : 'rgba(0, 0, 0, 0.85)'};
  pointer-events: none;
`

export interface MapCardProps {
  item: MapGaugeItem
  portalContainer?: HTMLElement | null
  onSaveLimit: (mapId: number, value: number) => void
}

export const MapCard: React.FC<MapCardProps> = React.memo(
  ({ item, portalContainer, onSaveLimit }) => {
    const { t } = useTranslation(['poi-plugin-map-hp', 'others'])

    const isFullyCleared = item.isCleared && item.now === 0
    const hasKnownMax = item.max > 0
    const progressAriaProps = hasKnownMax
      ? {
          'aria-valuemin': 0,
          'aria-valuemax': item.max,
          'aria-valuenow': item.now,
        }
      : {
          'aria-valuetext': t('Unknown'),
        }

    return (
      <Card
        className="map-card"
        data-map-id={item.id}
        data-map-type={item.mapType}
        data-warning={item.isBelowThreshold ? 'true' : undefined}
        $warning={item.isBelowThreshold}
      >
        <TitleRow>
          <BadgeTag
            className="area-label"
            intent={MAP_TYPE_INTENT[item.mapType]}
            minimal
          >
            {t(item.mapType)}
          </BadgeTag>
          <Code>{item.code}</Code>
          <MapName title={item.name}>{item.name}</MapName>
          {item.rankKey && (
            <BadgeTag intent={RANK_INTENT[item.rankKey] ?? Intent.NONE} minimal>
              {t(item.rankKey, { ns: 'others' })}
            </BadgeTag>
          )}
          {item.isTransport && (
            <BadgeTag intent={Intent.SUCCESS} minimal>
              {t('TP')}
            </BadgeTag>
          )}
          {item.gaugeNum != null && item.gaugeNum > 1 && (
            <BadgeTag minimal>{`P${item.gaugeNum}`}</BadgeTag>
          )}
          {isFullyCleared && (
            <BadgeTag intent={Intent.NONE} minimal>
              {t('Cleared')}
            </BadgeTag>
          )}
          {item.canSetThreshold && (
            <ThresholdPopover
              mapId={item.id}
              mapCode={item.code}
              limit={item.limit}
              max={item.max}
              portalContainer={portalContainer}
              onSaveLimit={onSaveLimit}
            />
          )}
        </TitleRow>

        <GaugeRow className="hp">
          <HPValueWrap className="hp-value">
            <HPValue>{hasKnownMax ? `${item.now} / ${item.max}` : '—'}</HPValue>
            {item.limit > 0 && (
              <LimitHint $warning={item.isBelowThreshold}>
                {t('Threshold {{value}}', { value: item.limit })}
              </LimitHint>
            )}
          </HPValueWrap>
          <HPBarContainer
            className="hp-bar-container"
            role="progressbar"
            aria-label={`${item.code} ${item.name}`}
            {...progressAriaProps}
          >
            <HPBarTrack className="hp-bar-base" $cleared={isFullyCleared}>
              <HPBarFill
                $hpStyle={item.hpStyle}
                className={`hp-bar-current progress-bar-${item.hpStyle}`}
                style={{ transform: `scaleX(${item.percent / 100})` }}
              />
            </HPBarTrack>
            {item.limit > 0 && hasKnownMax && (
              <HPIndicator
                style={{ left: `${item.limitPercent}%` }}
                title={t('Threshold {{value}}', { value: item.limit })}
              />
            )}
          </HPBarContainer>
        </GaugeRow>
      </Card>
    )
  },
)

MapCard.displayName = 'MapCard'
