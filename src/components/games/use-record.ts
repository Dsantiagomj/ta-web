import { useSyncExternalStore } from 'react'

import { gameDay } from '@/lib/games/day'
import { emptyRecord, parseRecord, RECORD_COOKIE, type GameRecord } from '@/lib/games/record'

const COOKIE = new RegExp(`(?:^|; *)${RECORD_COOKIE}=[^;]*`)
const listeners = new Set<() => void>()

/** Avisa de que una respuesta cambió la cookie: el navegador no lo hace. */
export const recordChanged = () => listeners.forEach((listener) => listener())

function subscribe(listener: () => void) {
  listeners.add(listener)
  // Al volver a la pestaña o con el botón Atrás: se pudo jugar en otra, o cambiar el día.
  window.addEventListener('pageshow', listener)
  document.addEventListener('visibilitychange', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('pageshow', listener)
    document.removeEventListener('visibilitychange', listener)
  }
}

const snapshot = () => `${gameDay(new Date())}|${COOKIE.exec(document.cookie)?.[0] ?? ''}`

/** Lo jugado en este navegador. En el servidor, como quien llega por primera vez. */
export function useRecord(): GameRecord {
  const [day = '', cookie = ''] = useSyncExternalStore(subscribe, snapshot, () => '').split('|')
  return parseRecord(cookie, day) ?? emptyRecord(day)
}
