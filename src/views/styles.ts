import { css } from 'styled-components'

import type { HpStyle } from '../types'

// Follows poi's vibrant surface variables (`--poi-background-color` and
// `--bp-surface-background-color-default-*`) with flat theme fallbacks so
// both standard and translucent/vibrant poi windows render cleanly.

export const poiSurface = (fallback: string) => css`
  background-color: var(--poi-background-color, ${fallback});
  backdrop-filter: blur(12px);
`

export const controlSurface = (
  state: 'rest' | 'hover' | 'active',
  fallback: string,
) => css`
  background-color: var(
    --bp-surface-background-color-default-${state},
    ${fallback}
  );
`

export const scrollbarStyle = css`
  &::-webkit-scrollbar {
    width: 10px;
    height: 10px;
  }

  &::-webkit-scrollbar-track {
    background: transparent;
  }

  &::-webkit-scrollbar-thumb {
    background: ${(props) =>
      props.theme.variant === 'light'
        ? props.theme.GRAY4
        : props.theme.GRAY1};
    border-radius: 5px;
    border: 2px solid transparent;
    background-clip: content-box;

    &:hover {
      background: ${(props) =>
        props.theme.variant === 'light'
          ? props.theme.GRAY2
          : props.theme.GRAY3};
      background-clip: content-box;
    }
  }

  scrollbar-width: thin;
  scrollbar-color: ${(props) =>
      props.theme.variant === 'light'
        ? props.theme.GRAY4
        : props.theme.GRAY1}
    transparent;
`

// Zero-dependency hex-to-rgba helper (replaces `polished` so the bundle stays
// tiny and avoids dragging in @babel/runtime helpers).
export const hexToRgba = (color: string, alpha: number): string => {
  const clamped = Math.min(1, Math.max(0, alpha))
  const hex = color.trim()
  if (hex.startsWith('#')) {
    const raw = hex.slice(1)
    if (raw.length === 3) {
      const r = Number.parseInt(raw[0] + raw[0], 16)
      const g = Number.parseInt(raw[1] + raw[1], 16)
      const b = Number.parseInt(raw[2] + raw[2], 16)
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
        return `rgba(${r}, ${g}, ${b}, ${clamped})`
      }
    } else if (raw.length === 6) {
      const r = Number.parseInt(raw.slice(0, 2), 16)
      const g = Number.parseInt(raw.slice(2, 4), 16)
      const b = Number.parseInt(raw.slice(4, 6), 16)
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
        return `rgba(${r}, ${g}, ${b}, ${clamped})`
      }
    }
  }
  return color
}

// Matches poi's assets/css/global.css palette.
export const HP_COLOR_FALLBACKS: Record<HpStyle, string> = {
  red: '#D33D17',
  orange: '#F57C00',
  yellow: '#FFC940',
  green: '#29A634',
}

export const hpColorVar = (style: HpStyle): string =>
  `var(--poi-${style}, ${HP_COLOR_FALLBACKS[style]})`
