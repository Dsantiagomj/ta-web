// La vuelta desde una página en grande (el tablero, los intercambios) a aquella de la que se salió con
// «Ver en grande»: a la misma altura y con lo último que se vio. Va en `sessionStorage`: es de esta
// pestaña, y se borra al volver, al llegar a la página en grande por otro lado y al cerrar sesión
// (src/lib/progress-sync/account-traces.ts).
import { useSyncExternalStore } from 'react'

import { readText, removeKey, sessionStore, writeText } from '@/lib/browser-storage/storage'

export type ReturnWay = {
  /** La página, con su `#paso-N`. */
  href: string
  /** «Volver al paso 9 de Nebuloso». */
  label: string
  /** La altura de la página. */
  y: number
}

export const pathOf = (href: string) => new URL(href, window.location.origin).pathname

/** De qué página de esta web se viene. */
export function cameFrom(): string | null {
  if (!document.referrer) return null
  const from = new URL(document.referrer)
  return from.origin === window.location.origin ? from.pathname : null
}

const never = () => () => {}

/**
 * `key`, dónde se guarda; `page`, la página en grande; `texts`, los textos propios de esa vuelta, sin
 * los que no vale.
 */
export function createReturnWay<Way extends ReturnWay>(
  key: string,
  page: string,
  texts: readonly (keyof Way)[] = [],
) {
  const read = (): string | null => readText(sessionStore(), key) ?? null
  /** Lo guardado, o `null` si no hay nada o no se entiende. */
  const parse = (saved: string | null): Way | null => {
    try {
      const way = JSON.parse(saved ?? 'null') as Way | null
      const whole = (['href', 'label', ...texts] as const).every(
        (text) => typeof way?.[text] === 'string',
      )
      return way && whole && pathOf(way.href) ? way : null
    } catch {
      return null
    }
  }
  return {
    page,
    save(way: Way) {
      // Sin almacenamiento, la vuelta es la del navegador.
      writeText(sessionStore(), key, JSON.stringify(way))
    },
    forget() {
      removeKey(sessionStore(), key)
    },
    saved: () => parse(read()),
    /** Si esta página puede ser a la que se vuelve: lo demás, `takeWay` incluido, se baja solo entonces
        (come-back.ts). */
    has: () => read() !== null,
    /** En la página en grande, a dónde se vuelve; `null` si no se vino de ningún sitio. */
    useWay(): Way | null {
      const way = parse(useSyncExternalStore(never, read, () => null))
      return way && pathOf(way.href) === cameFrom() ? way : null
    },
  }
}
