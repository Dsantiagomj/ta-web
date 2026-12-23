'use client'

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { PostList } from './PostList'
import { boardStrings as s } from './strings'
import type { BoardPlace } from './types'

import './board.css'

// El panel lateral del tablero (C1; DESIGN.md, Notice board): los anuncios del paso o de la guía
// donde se abrió y los propios. En pantalla ancha es un panel que convive con la página; en las
// medianas va encima, y en el móvil es una hoja desde abajo.

export type BoardPanelProps = {
  place: BoardPlace
  /** El servidor del personaje principal; `null` si no lo dijo. */
  server: string | null
  premium: boolean
  unread: boolean
  open: boolean
  onClose: () => void
  returnFocus: () => void
}

type Tab = 'here' | 'mine'

const SIDE = '(min-width: 64rem)'
/** Desde aquí la página cede el sitio al panel (board.css). */
const YIELDS = '(min-width: 80rem)'

const html = () => document.documentElement

/**
 * Abre o cierra el panel. Donde la página cede su sitio, todo cambia de ancho a la vez: va en una
 * transición de vista, salvo con movimiento reducido.
 */
function moving(run: () => void) {
  const smooth =
    window.matchMedia(YIELDS).matches &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!smooth || !document.startViewTransition) return run()
  html().dataset.boardMoving = ''
  const done = () => delete html().dataset.boardMoving
  document.startViewTransition(run).finished.then(done, done)
}

const Cross = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
)

export function BoardPanel(props: BoardPanelProps) {
  const { place, server, premium, unread, open, onClose, returnFocus } = props
  const [tab, setTab] = useState<Tab>('here')
  // La lista llega de nuevo cada vez que se abre: no hay consultas periódicas.
  const [opened, setOpened] = useState(0)
  const [wasOpen, setWasOpen] = useState(false)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setOpened(opened + 1)
      setTab('here')
    }
  }
  // Se eligió otro paso con el panel abierto: enseña los suyos.
  const [shown, setShown] = useState(place)
  if (shown.ref !== place.ref) {
    setShown(place)
    setTab('here')
  }
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const focusBack = useEffectEvent(returnFocus)

  // Sincroniza con el <dialog>, fuera de React: lo abre junto a la página o, sin sitio, encima.
  useEffect(() => {
    const panel = dialog.current
    if (!panel || !open) return
    const side = window.matchMedia(SIDE)
    const show = () => {
      if (side.matches) panel.show()
      else panel.showModal()
      title.current?.focus({ preventScroll: true })
    }
    // La ventana pasa de móvil a escritorio o al revés con el panel abierto.
    const swap = () => {
      panel.close()
      show()
    }
    moving(() => {
      html().dataset.boardPanel = ''
      show()
    })
    side.addEventListener('change', swap)
    return () => {
      side.removeEventListener('change', swap)
      moving(() => {
        delete html().dataset.boardPanel
        panel.close()
        focusBack()
      })
    }
  }, [open])

  const pick = (next: Tab) => (
    <button
      type="button"
      className="tb-seg__b"
      aria-pressed={tab === next}
      onClick={() => setTab(next)}
    >
      {next === 'here' ? s.tabs.here[place.kind] : s.tabs.mine}
      {next === 'mine' && unread && <i className="tb-dot" role="img" aria-label={s.tabs.unread} />}
    </button>
  )
  const url =
    tab === 'mine'
      ? '/api/tablero/mios'
      : `/api/tablero?${new URLSearchParams({
          place: `${place.kind}:${place.ref}`,
          ...(server && { server }),
        })}`

  return createPortal(
    <dialog
      ref={dialog}
      className="tb-panel"
      aria-label={s.title}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onKeyDown={(event) => {
        // Abierto junto a la página no es modal, y el navegador no lo cierra con Escape.
        if (event.key !== 'Escape' || event.defaultPrevented) return
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        // Un clic en el fondo: el <dialog> es toda la hoja, y lo de dentro lo cubre entero.
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="tb-panel__h">
        <h2 ref={title} tabIndex={-1}>
          {s.title}
        </h2>
        <button type="button" className="tb-ib" aria-label={s.close} onClick={onClose}>
          <Cross />
        </button>
      </div>
      <div className="tb-panel__t">
        <div className="tb-seg" role="group" aria-label={s.tabs.label}>
          {pick('here')}
          {pick('mine')}
        </div>
      </div>
      <div
        key={`${tab}-${place.ref}`}
        className="tb-panel__b"
        data-dir={tab === 'here' ? '-1' : '1'}
      >
        {opened > 0 && (
          <PostList
            key={opened}
            url={url}
            mine={tab === 'mine'}
            place={place}
            server={server}
            premium={premium}
          />
        )}
      </div>
    </dialog>,
    document.body,
  )
}
