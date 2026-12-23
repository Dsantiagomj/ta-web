// Lo que se va sabiendo del tablero con la página abierta: lo que falta por leer y a quién hay que
// decirle que algo cambió. Va con el botón de la cuenta, en todas las páginas con sesión: lo usan él,
// el botón de los pasos y la página del tablero. Quien pregunta al servidor es live.ts, que se baja
// aparte y solo si el servidor avisa en vivo.
import { useEffect, useEffectEvent, useSyncExternalStore } from 'react'

import type { Me } from '@/lib/site/me'

type Board = NonNullable<Extract<Me, { signedIn: true }>['board']>
/** Lo que dice GET /api/tablero/novedades, y también /api/me al cargar la página. */
export type News = Pick<Board, 'unread' | 'latest' | 'added'>

/** Lo último que dijo el servidor en esta página; antes, vale lo de /api/me. */
let news: News | undefined
/** Las conversaciones leídas desde entonces: el punto de la cuenta y el de «Los míos» bajan a la vez. */
let read = 0
/** Las leídas mientras se pregunta: si se restaran ya, el punto se apagaría y volvería a salir. */
let held: number | null = null
const listeners = new Set<() => void>()

const notify = () => listeners.forEach((listener) => listener())

/** Se leyó una conversación que tenía algo nuevo. */
export function markRead() {
  if (held !== null) held += 1
  else {
    read += 1
    notify()
  }
}

/** Lo que falta por leer según lo último que se supo, con lo leído ya restado. */
export const unreadNow = (atLoad: number): number => Math.max((news?.unread ?? atLoad) - read, 0)
export const newsNow = (atLoad: News): News => news ?? atLoad

/** Se va a preguntar: hasta `settle`, lo que se lee se apunta aparte. */
export const hold = () => void (held ??= 0)
/** Cuántas se leyeron desde `hold`: con alguna, lo que llegue puede contarla todavía. */
export const heldReads = () => held ?? 0
/** Lo que contestó el servidor o, sin respuesta, lo de antes con lo leído entretanto. */
export function settle(fresh: News | null) {
  if (fresh) {
    news = fresh
    read = 0
  } else read += held ?? 0
  held = null
  notify()
}
/** Es otra cuenta, o /api/me volvió a decir lo que hay: vale lo suyo. */
export function forgetNews() {
  news = undefined
  read = 0
  held = null
  notify()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Si queda alguna conversación con algo sin leer; `atLoad`, las que dijo /api/me. */
export const useUnread = (atLoad: number): boolean =>
  useSyncExternalStore(
    subscribe,
    () => unreadNow(atLoad) > 0,
    () => atLoad > 0,
  )

/** Lo último sin ver, para el aviso. */
export const useNews = (atLoad: News | undefined): News | undefined =>
  useSyncExternalStore(
    subscribe,
    () => news,
    () => undefined,
  ) ?? atLoad

/** Los anuncios que cambiaron; `null` si pudo ser cualquiera, al volver de estar sin conexión. */
export type Changed = ReadonlySet<string> | null
/** `false`: no se pudo releer, y habrá que volver a intentarlo. */
type Run = (changed: Changed) => unknown

/**
 * La conversación abierta se relee y se da por leída antes de preguntar qué falta por leer, y las
 * listas después: así nadie avisa de lo que ya se está viendo.
 */
const runs = { conversation: new Set<Run>(), lists: new Set<Run>() }

/** Se entera de lo que cambia en el tablero, si el servidor avisa en vivo. */
export function useLive(who: keyof typeof runs, run: Run) {
  const latest = useEffectEvent(run)
  useEffect(() => {
    const one: Run = (changed) => latest(changed)
    runs[who].add(one)
    return () => {
      runs[who].delete(one)
    }
  }, [who])
}

export const tellPage = (who: keyof typeof runs, changed: Changed): Promise<unknown[]> =>
  Promise.all([...runs[who]].map((run) => run(changed)))

/** Si alguien lo puede estar viendo: un panel cerrado sigue en la página. */
export const onScreen = (element: Element | null): boolean =>
  document.visibilityState === 'visible' && (element?.getClientRects().length ?? 0) > 0
