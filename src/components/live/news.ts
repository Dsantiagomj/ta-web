// Lo que se va sabiendo de una parte con conversaciones (el tablero, los intercambios) con la página
// abierta: en cuántas hay algo sin leer y quién quiere saber que algo cambió. Va en los trozos de sus
// páginas, así que solo lleva lo que usan sus partes: lo que pregunta al servidor está en live.ts.
import { useEffect, useEffectEvent, useSyncExternalStore } from 'react'

/** Los ids de lo que cambió; `null` si pudo ser cualquiera, al volver de estar sin conexión. */
export type Changed = ReadonlySet<string> | null
/**
 * Relee lo suyo; `false` si no pudo, y habrá que intentarlo otra vez. `follow` se llama antes, con la
 * conversación: dice si se está viendo y, con un mensaje nuevo, sigue el final o avisa de él.
 */
export type Run = (changed: Changed, follow: Follow) => unknown
export type Follow = (thread: Element | null, say: (text: string) => void) => boolean

export type NewsPage<News> = {
  /** Lo último que dijo el servidor en esta página; antes, vale lo de /api/me. */
  news: News | undefined
  /** Las conversaciones leídas desde entonces: los puntos bajan sin preguntar otra vez. */
  read: number
  /** Las leídas mientras se pregunta: si se restaran ya, el punto se apagaría y volvería a salir. */
  held: number | null
  points: Set<() => void>
  conversation: Set<Run>
  lists: Set<Run>
}

export const repaint = (page: Pick<NewsPage<unknown>, 'points'>) =>
  page.points.forEach((paint) => paint())

/** Una parte de la web con sus novedades: el tablero tiene las suyas y los intercambios, otras. */
export function createNews<News extends { unread: number }>() {
  const page: NewsPage<News> = {
    news: undefined,
    read: 0,
    held: null,
    points: new Set(),
    conversation: new Set(),
    lists: new Set(),
  }
  const subscribe = (paint: () => void) => {
    page.points.add(paint)
    return () => {
      page.points.delete(paint)
    }
  }
  return {
    page,
    subscribe,
    /** Se leyó una conversación que tenía algo nuevo. */
    markRead() {
      if (page.held === null) page.read++
      else page.held++
      repaint(page)
    },
    /** Si queda alguna conversación con algo sin leer; `atLoad`, las que dijo /api/me. */
    useUnread: (atLoad: number): boolean =>
      useSyncExternalStore(
        subscribe,
        () => (page.news?.unread ?? atLoad) > page.read,
        () => atLoad > 0,
      ),
    /** Se entera de lo que cambia, si el servidor avisa en vivo (live.ts). */
    useLive(who: 'conversation' | 'lists', run: Run) {
      const latest = useEffectEvent(run)
      useEffect(() => {
        // Se apunta en el canal en vivo (live.ts), que vive fuera de React.
        const one: Run = (...how) => latest(...how)
        page[who].add(one)
        return () => {
          page[who].delete(one)
        }
      }, [who])
    },
  }
}
