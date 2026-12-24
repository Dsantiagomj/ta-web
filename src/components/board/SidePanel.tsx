import { useEffect, useEffectEvent, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'

import { BACK, CLOSE, GROW, Stroke } from './icons'
import { sidePanelStrings as s } from './side-panel-strings'

import './board.css'

// El panel lateral del tablero y de los intercambios de almas (DESIGN.md, Notice board). En pantalla
// ancha convive con la página; en las medianas va encima, y en el móvil es una hoja desde abajo.

/** Desde aquí el panel va junto a la página. */
export const SIDE = '(min-width: 64rem)'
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

export type SidePanelProps = {
  /** Los ponen quienes mueven el foco dentro del panel. */
  dialog: RefObject<HTMLDialogElement | null>
  title: RefObject<HTMLHeadingElement | null>
  label: string
  heading: string
  open: boolean
  /** Se vuelve de la página en grande: aparece ya con el panel, sin animar la entrada. */
  still: boolean
  /** Sin él, se está en la lista. */
  back?: { label: string; run: () => void }
  /** Lo mismo que se ve aquí, en su página. */
  grow: { href: string; onClick: () => void }
  onClose: () => void
  returnFocus: () => void
  children: ReactNode
}

export function SidePanel(props: SidePanelProps) {
  const { dialog, title, label, heading, open, still, back, grow, onClose } = props
  const focusBack = useEffectEvent(props.returnFocus)
  const entering = useEffectEvent((run: () => void) => (still ? run() : moving(run)))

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
    entering(() => {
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
  }, [open, dialog, title])

  return createPortal(
    <dialog
      ref={dialog}
      className="tb-panel"
      aria-label={label}
      onCancel={(event) => {
        // React también sube aquí el de un diálogo de dentro, que solo se cierra él.
        if (event.target !== event.currentTarget) return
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
      <div className="tb-panel__h" data-deep={back ? '' : undefined}>
        {back && (
          <button type="button" className="tb-ib" aria-label={back.label} onClick={back.run}>
            <Stroke d={BACK} />
          </button>
        )}
        <h2 ref={title} tabIndex={-1}>
          {heading}
        </h2>
        <a className="tb-btn tb-grow" href={grow.href} aria-label={s.grow} onClick={grow.onClick}>
          <Stroke d={GROW} />
          <span>{s.grow}</span>
        </a>
        <button type="button" className="tb-ib" aria-label={s.close} onClick={onClose}>
          <Stroke d={CLOSE} />
        </button>
      </div>
      {props.children}
    </dialog>,
    document.body,
  )
}
