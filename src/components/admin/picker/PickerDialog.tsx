'use client'

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

import { CloseIcon, SearchIcon } from '../quest-picker/icons'

/** Lo que tarda en cerrarse (CSS, `_panel-route.scss`); con movimiento reducido, nada. */
const CLOSE_MS = 180

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export interface PickerLabels {
  close: string
  hintPick: string
  hintMove: string
  hintClose: string
}

/**
 * El diálogo de los selectores del panel (`ta-picker`): su título, el botón de cerrar y las
 * teclas; dentro, un `PickerSearch` y su lista. Cerrado no pinta nada; al cerrar espera a que
 * acabe la animación para desmontar lo de dentro, que al abrirse de nuevo empieza de cero.
 */
export function PickerDialog({
  open,
  ...props
}: {
  open: boolean
  title: string
  description?: string
  labels: PickerLabels
  onClose: () => void
  children: ReactNode
}) {
  const [phase, setPhase] = useState<'closed' | 'open' | 'closing'>(open ? 'open' : 'closed')
  if (open && phase !== 'open') setPhase('open')
  if (!open && phase === 'open') setPhase('closing')

  // Temporizador del navegador: desmonta el diálogo cuando acaba su animación de cierre.
  useEffect(() => {
    if (phase !== 'closing') return
    const timer = window.setTimeout(() => setPhase('closed'), reducedMotion() ? 0 : CLOSE_MS)
    return () => window.clearTimeout(timer)
  }, [phase])

  if (phase === 'closed' || typeof document === 'undefined') return null
  return createPortal(<Box {...props} closing={phase === 'closing'} />, document.body)
}

function Box({
  title,
  description,
  labels,
  closing,
  onClose,
  children,
}: Omit<Parameters<typeof PickerDialog>[0], 'open'> & { closing: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  // Abre el diálogo modal al montarse, con el foco en el buscador (lo atrapa y pone Esc el
  // navegador), y lo cierra al desmontarse.
  useEffect(() => {
    const dialog = ref.current
    if (!dialog || dialog.open) return
    dialog.showModal()
    dialog.querySelector('input')?.focus()
    return () => dialog.close()
  }, [])

  const close = () => {
    if (!closing) onClose()
  }

  return (
    <dialog
      aria-labelledby={titleId}
      className="ta-picker"
      data-closing={closing ? 'true' : undefined}
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close()
      }}
      ref={ref}
    >
      <div className="ta-picker__head">
        <div>
          <h2 className="ta-picker__title" id={titleId}>
            {title}
          </h2>
          {description ? <p className="ta-picker__description">{description}</p> : null}
        </div>
        <button aria-label={labels.close} className="ta-icon-btn" onClick={close} type="button">
          <CloseIcon />
        </button>
      </div>
      {children}
      <div aria-hidden="true" className="ta-picker__foot">
        <span>{labels.hintPick}</span>
        <span>{labels.hintMove}</span>
        <span>{labels.hintClose}</span>
      </div>
    </dialog>
  )
}

/** El buscador de un selector: el foco se queda en él y `activeId` dice qué fila está marcada. */
export function PickerSearch({
  label,
  placeholder,
  listId,
  activeId,
  value,
  onChange,
  onMove,
  onEnter,
}: {
  label: string
  placeholder: string
  listId: string
  activeId?: string
  value: string
  onChange: (value: string) => void
  onMove: (step: 1 | -1) => void
  onEnter: () => void
}) {
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      onMove(event.key === 'ArrowDown' ? 1 : -1)
    } else if (event.key === 'Enter') {
      // Dentro del formulario del documento, Enter lo enviaría.
      event.preventDefault()
      onEnter()
    }
  }
  return (
    <div className="ta-picker__search">
      <SearchIcon size={18} />
      <input
        aria-activedescendant={activeId}
        aria-controls={listId}
        aria-expanded="true"
        aria-label={label}
        autoComplete="off"
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        role="combobox"
        type="text"
        value={value}
      />
    </div>
  )
}
