import {
  Button,
  FormGroup,
  Intent,
  NumericInput,
  Popover,
} from '@blueprintjs/core'
import React, { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import styled from 'styled-components'

const PopoverBody = styled.div`
  padding: 12px;
  min-width: 210px;
`

const PopoverActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 8px;
`

interface ThresholdPopoverFormProps {
  inputId: string
  draft: string
  max: number
  bodyRef: React.RefObject<HTMLDivElement>
  onDraftChange: (value: string) => void
  onSave: () => void
  onClear: () => void
}

// Separate component so Blueprint's Popover only mounts FormGroup/NumericInput
// while the overlay is open, without passing empty `content` (which causes
// Blueprint v6 to disable the Popover and warn).
const ThresholdPopoverForm: React.FC<ThresholdPopoverFormProps> = React.memo(
  ({ inputId, draft, max, bodyRef, onDraftChange, onSave, onClear }) => {
    const { t } = useTranslation('poi-plugin-map-hp')

    const handleKeyDown = useCallback(
      (event: React.KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'Enter') {
          event.preventDefault()
          onSave()
        }
      },
      [onSave],
    )

    return (
      <PopoverBody ref={bodyRef}>
        <FormGroup
          label={t('Threshold')}
          labelFor={inputId}
          helperText={max > 0 ? `0 – ${max}` : undefined}
        >
          <NumericInput
            id={inputId}
            fill
            min={0}
            max={max > 0 ? max : undefined}
            clampValueOnBlur
            value={draft}
            onValueChange={(_valueAsNumber, valueAsString) =>
              onDraftChange(valueAsString)
            }
            onKeyDown={handleKeyDown}
          />
        </FormGroup>
        <PopoverActions>
          <Button
            intent={Intent.DANGER}
            variant="outlined"
            size="small"
            icon="cross"
            aria-label={t('Clear')}
            onClick={onClear}
          >
            {t('Clear')}
          </Button>
          <Button
            intent={Intent.SUCCESS}
            size="small"
            icon="tick"
            aria-label={t('Save')}
            onClick={onSave}
          >
            {t('Save')}
          </Button>
        </PopoverActions>
      </PopoverBody>
    )
  },
)

ThresholdPopoverForm.displayName = 'ThresholdPopoverForm'

export interface ThresholdPopoverProps {
  mapId: number
  mapCode: string
  limit: number
  max: number
  portalContainer?: HTMLElement | null
  onSaveLimit: (mapId: number, value: number) => void
}

export const ThresholdPopover: React.FC<ThresholdPopoverProps> = React.memo(
  ({ mapId, mapCode, limit, max, portalContainer, onSaveLimit }) => {
    const { t } = useTranslation('poi-plugin-map-hp')
    const inputId = useId()
    const [isOpen, setIsOpen] = useState(false)
    const [draft, setDraft] = useState<string>(() =>
      limit > 0 ? String(limit) : '0',
    )
    const triggerWrapRef = useRef<HTMLSpanElement>(null)
    const bodyRef = useRef<HTMLDivElement>(null)

    const restoreTriggerFocus = useCallback(() => {
      triggerWrapRef.current?.querySelector('button')?.focus()
    }, [])

    const handleInteraction = useCallback(
      (nextOpen: boolean) => {
        if (nextOpen) {
          setDraft(limit > 0 ? String(limit) : '0')
        }
        setIsOpen(nextOpen)
      },
      [limit],
    )

    // Blueprint's Overlay2 binds its outside-click listener on the global
    // `document`, so portals mounted into a pop-out window's separate document
    // never dismiss on clicks or Escape inside that window. Listen on the
    // portal's ownerDocument when it differs from the main document.
    useEffect(() => {
      if (!isOpen) return
      const portalDoc = portalContainer?.ownerDocument
      if (!portalDoc || portalDoc === document) return

      const handleMouseDown = (event: MouseEvent) => {
        const target = event.target as Node | null
        if (!target) return
        if (bodyRef.current?.contains(target)) return
        if (triggerWrapRef.current?.contains(target)) return
        setIsOpen(false)
      }

      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          setIsOpen(false)
          restoreTriggerFocus()
        }
      }

      portalDoc.addEventListener('mousedown', handleMouseDown, true)
      portalDoc.addEventListener('keydown', handleKeyDown, true)
      return () => {
        portalDoc.removeEventListener('mousedown', handleMouseDown, true)
        portalDoc.removeEventListener('keydown', handleKeyDown, true)
      }
    }, [isOpen, portalContainer, restoreTriggerFocus])

    const handleSave = useCallback(() => {
      const parsed = Number(draft)
      let next = Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0
      if (max > 0 && next > max) {
        next = max
      }
      onSaveLimit(mapId, next)
      setIsOpen(false)
    }, [draft, mapId, max, onSaveLimit])

    const handleClear = useCallback(() => {
      onSaveLimit(mapId, 0)
      setDraft('0')
      setIsOpen(false)
    }, [mapId, onSaveLimit])

    const buttonTitle =
      limit > 0 ? t('Threshold {{value}}', { value: limit }) : t('Threshold')

    return (
      <span ref={triggerWrapRef}>
        <Popover
          isOpen={isOpen}
          onInteraction={handleInteraction}
          placement="top-end"
          portalContainer={portalContainer ?? undefined}
          content={
            <ThresholdPopoverForm
              inputId={inputId}
              draft={draft}
              max={max}
              bodyRef={bodyRef}
              onDraftChange={setDraft}
              onSave={handleSave}
              onClear={handleClear}
            />
          }
        >
          <Button
            variant="minimal"
            size="small"
            icon="cog"
            intent={limit > 0 ? Intent.SUCCESS : Intent.NONE}
            aria-label={t('Set threshold for {{map}}', { map: mapCode })}
            title={buttonTitle}
          />
        </Popover>
      </span>
    )
  },
)

ThresholdPopover.displayName = 'ThresholdPopover'
