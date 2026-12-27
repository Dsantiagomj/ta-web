'use client'

import { useCallback, useRef, useSyncExternalStore, type MouseEvent } from 'react'

import { OVERLAY_SIZE } from './open-window'
import { overlayStrings as s } from './strings'

/** Por debajo de este alto no cabe nada entre la cabecera y los botones de abajo. */
const MIN_INNER_HEIGHT = 120

/**
 * Minimizar la ventana (DESIGN.md, Game overlay): se encoge hasta su cabecera, con el título y el
 * paso, y vuelve al alto que tenía. Está minimizada cuando es así de baja, no porque se pulsara el
 * botón: también si se encogió a mano, y nunca si el navegador no la dejó cambiar de tamaño.
 *
 * Al encogerse conserva su esquina de arriba a la izquierda, así que al agrandarla vuelve a su
 * sitio. El navegador solo deja cambiarla dentro de un clic en ella.
 */
export function useMinimize(win: Window) {
  /** El alto que tenía al minimizarla con el botón; si se encogió a mano, el de siempre. */
  const tall = useRef<number>(OVERLAY_SIZE.height)
  // El tamaño de la ventana.
  const watch = useCallback(
    (tell: () => void) => {
      win.addEventListener('resize', tell)
      return () => win.removeEventListener('resize', tell)
    },
    [win],
  )
  const isMin = useSyncExternalStore(watch, () => win.innerHeight < MIN_INNER_HEIGHT)

  function toggle(event: MouseEvent<HTMLElement>) {
    if (!isMin) tall.current = win.innerHeight
    const header = event.currentTarget.closest<HTMLElement>('.ov__top')
    const inner = isMin ? tall.current : (header?.offsetHeight ?? 0)
    try {
      // resizeTo cuenta el marco de la ventana.
      win.resizeTo(win.outerWidth, inner + win.outerHeight - win.innerHeight)
    } catch {
      // Si no deja, se queda como está.
    }
  }

  return {
    isMin,
    button: (
      <button
        type="button"
        className="ov__tool"
        aria-label={isMin ? s.restore : s.minimize}
        title={isMin ? s.restore : s.minimize}
        onClick={toggle}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path
            d={isMin ? 'M3.5 3.5h9v9h-9z' : 'M3.5 12h9'}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    ),
  }
}
