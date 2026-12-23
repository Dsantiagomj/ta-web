'use client'

import { useEffect, useRef, useState } from 'react'

function DotsIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <g fill="currentColor">
        <circle cx="5" cy="12" r="2" />
        <circle cx="12" cy="12" r="2" />
        <circle cx="19" cy="12" r="2" />
      </g>
    </svg>
  )
}

/** Una opción del menú; `disabled` se lee pero no se pulsa, y `danger` va en rojo. */
export type MenuOption<Id extends string = string> = {
  id: Id
  label: string
  disabled?: boolean
  danger?: boolean
}

/**
 * El «…» de un comentario o de un anuncio: un menú que se cierra con Esc, un clic fuera o al salir
 * el foco. Cada isla lo viste con su `prefix` (`cmt-menu`, `tb-menu`). Sin componentes de
 * src/components/ui: va en trozos que se bajan aparte (AGENTS.md).
 */
export function OptionsMenu<Id extends string>({
  prefix,
  id,
  label,
  options,
  onPick,
}: {
  prefix: string
  id: string
  label: string
  options: MenuOption<Id>[]
  onPick: (option: Id, opener: HTMLElement | null) => void
}) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const items = () => [
    ...(root.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ??
      []),
  ]

  // Sincroniza con el DOM: lleva el foco al menú abierto, lo deja entero a la vista (cerca del
  // borde de abajo, el foco solo traía la primera opción) y lo cierra al pulsar fuera.
  useEffect(() => {
    if (!open) return
    items()[0]?.focus({ preventScroll: true })
    root.current?.querySelector('[role="menu"]')?.scrollIntoView({ block: 'nearest' })
    const away = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])

  if (options.length === 0) return <span />

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      if (!open) return
      // Solo cierra el menú, no el diálogo que lo contiene.
      event.preventDefault()
      event.stopPropagation()
      setOpen(false)
      button.current?.focus()
      return
    }
    if (!open || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const all = items()
    const at = all.indexOf(document.activeElement as HTMLButtonElement)
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? all.length - 1
          : (at + (event.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length
    all[next]?.focus()
  }

  return (
    <div
      className={`${prefix}-menu`}
      ref={root}
      data-open={open ? '' : undefined}
      onKeyDown={onKeyDown}
      onBlur={(event) => {
        const to = event.relatedTarget
        if (open && !(to instanceof Node && root.current?.contains(to))) setOpen(false)
      }}
    >
      <button
        type="button"
        id={`${prefix}-menu-${id}`}
        ref={button}
        className={`${prefix}-menu__btn`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen(!open)}
      >
        <DotsIcon />
      </button>
      {/* Cerrado sigue en el DOM, con visibility: hidden, para verlo salir (DESIGN.md, Motion). */}
      <ul className={`${prefix}-menu__list`} role="menu" aria-label={label}>
        {options.map((option) => (
          <li key={option.id} role="none">
            <button
              type="button"
              role="menuitem"
              disabled={option.disabled}
              data-danger={option.danger ? '' : undefined}
              tabIndex={-1}
              onClick={() => {
                setOpen(false)
                onPick(option.id, button.current)
              }}
            >
              {option.label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
