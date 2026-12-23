// Lo que se va sabiendo del tablero con la página abierta: cuántas conversaciones tienen algo sin leer
// y quién quiere saber que algo cambió. Va también en el trozo de la página del tablero, así que solo
// lleva lo que usan sus partes: lo que pregunta al servidor está en live.ts, y se baja aparte.
import { useEffect, useEffectEvent, useSyncExternalStore } from 'react'

import type { Me } from '@/lib/site/me'

type Board = NonNullable<Extract<Me, { signedIn: true }>['board']>
/** Lo que dice GET /api/tablero/novedades, y también /api/me al cargar la página. */
export type News = Pick<Board, 'unread' | 'latest' | 'added'>

/** Los anuncios que cambiaron; `null` si pudo ser cualquiera, al volver de estar sin conexión. */
export type Changed = ReadonlySet<string> | null
/**
 * Relee lo suyo; `false` si no pudo, y habrá que intentarlo otra vez. `follow` se llama antes, con la
 * conversación: dice si se está viendo y, con un mensaje nuevo, sigue el final o avisa de él.
 */
export type Run = (changed: Changed, follow: Follow) => unknown
export type Follow = (thread: Element | null, say: (text: string) => void) => boolean

export const page = {
  /** Lo último que dijo el servidor en esta página; antes, vale lo de /api/me. */
  news: undefined as News | undefined,
  /** Las conversaciones leídas desde entonces: los puntos bajan sin preguntar otra vez. */
  read: 0,
  /** Las leídas mientras se pregunta: si se restaran ya, el punto se apagaría y volvería a salir. */
  held: null as number | null,
  points: new Set<() => void>(),
  conversation: new Set<Run>(),
  lists: new Set<Run>(),
}
export const repaint = () => page.points.forEach((paint) => paint())

/** Se leyó una conversación que tenía algo nuevo. */
export function markRead() {
  if (page.held === null) page.read++
  else page.held++
  repaint()
}

export const subscribe = (paint: () => void) => {
  page.points.add(paint)
  return () => {
    page.points.delete(paint)
  }
}

/** Si queda alguna conversación con algo sin leer; `atLoad`, las que dijo /api/me. */
export const useUnread = (atLoad: number): boolean =>
  useSyncExternalStore(
    subscribe,
    () => (page.news?.unread ?? atLoad) > page.read,
    () => atLoad > 0,
  )

/** Se entera de lo que cambia en el tablero, si el servidor avisa en vivo (live.ts). */
export function useLive(who: 'conversation' | 'lists', run: Run) {
  const latest = useEffectEvent(run)
  useEffect(() => {
    const one: Run = (...how) => latest(...how)
    page[who].add(one)
    return () => {
      page[who].delete(one)
    }
  }, [who])
}
