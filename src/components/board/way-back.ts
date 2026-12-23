// El camino de vuelta del tablero (C1; DESIGN.md, Notice board): de qué paso o guía se salió con «Ver
// en grande», para volver a la misma altura y con lo último que se vio. Va en `sessionStorage`: es de
// esta pestaña, y se borra al volver, al ir al tablero por otro lado y al cerrar sesión
// (src/lib/progress-sync/account-traces.ts).
import { useSyncExternalStore } from 'react'

import { BOARD_WAY_BACK_KEY } from '@/lib/browser-storage/keys'
import { readText, removeKey, sessionStore, writeText } from '@/lib/browser-storage/storage'

import { BOARD_PATH, type BoardView } from './board-url'

export type WayBack = Pick<BoardView, 'mine' | 'post' | 'form'> & {
  /** La página, con su `#paso-N`. */
  href: string
  /** «Volver al paso 9 de Nebuloso». */
  label: string
  /** El sitio, como en la dirección del tablero: `step:<stepId>` o `guide:<slug>`. */
  place: string
  /** La altura de la página, y la del paso, que se desliza por su cuenta. */
  y: number
  inner: number
}

const pathOf = (href: string) => new URL(href, window.location.origin).pathname

/** De qué página de esta web se viene. */
function cameFrom(): string | null {
  if (!document.referrer) return null
  const from = new URL(document.referrer)
  return from.origin === window.location.origin ? from.pathname : null
}

const read = (): string | null => readText(sessionStore(), BOARD_WAY_BACK_KEY) ?? null

/** Lo guardado, o `null` si no hay nada o no se entiende. */
function parse(saved: string | null): WayBack | null {
  try {
    const way = JSON.parse(saved ?? 'null') as WayBack | null
    const whole = [way?.href, way?.label, way?.place].every((part) => typeof part === 'string')
    return whole && pathOf(way!.href) ? way : null
  } catch {
    return null
  }
}

export function saveWay(way: WayBack) {
  // Sin almacenamiento, la vuelta es la del navegador.
  writeText(sessionStore(), BOARD_WAY_BACK_KEY, JSON.stringify(way))
}

export function forgetWay() {
  removeKey(sessionStore(), BOARD_WAY_BACK_KEY)
}

/** En el tablero, apunta lo que se está viendo, para que el panel vuelva con ello. */
export function keepView({ mine, post, form, para }: BoardView) {
  const way = parse(read())
  if (!way) return
  // Un anuncio de otro sitio no cabe en el panel de este.
  const fits = mine || para === way.place
  saveWay({ ...way, mine, post: fits ? post : '', form: para === way.place && form })
}

const never = () => () => {}

/** En el tablero, el sitio al que se vuelve; `null` si no se vino de uno. */
export function useWay(): WayBack | null {
  const way = parse(useSyncExternalStore(never, read, () => null))
  return way && pathOf(way.href) === cameFrom() ? way : null
}

/** Si esta página puede ser a la que se vuelve: lo demás se baja solo entonces (come-back.ts). */
export const hasWay = () => read() !== null

/**
 * Al llegar a una página con pasos: el camino, si es una vuelta desde el tablero, por su enlace o por
 * las flechas del navegador. Solo vale una vez.
 */
export function takeWay(restored = false): WayBack | null {
  const way = parse(read())
  if (!way) {
    forgetWay()
    return null
  }
  if (pathOf(way.href) !== window.location.pathname) return null
  forgetWay()
  const [entry] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
  const back = restored || cameFrom() === BOARD_PATH || entry?.type === 'back_forward'
  return back ? way : null
}
