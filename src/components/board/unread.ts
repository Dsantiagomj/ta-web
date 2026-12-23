// Las conversaciones que se leyeron desde que /api/me dijo cuántas tenían algo nuevo: el punto del
// menú de la cuenta y el de «Los míos» bajan a la vez, sin preguntar otra vez al servidor.
import { useSyncExternalStore } from 'react'

let read = 0
const listeners = new Set<() => void>()

export function markRead() {
  read += 1
  for (const listener of listeners) listener()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Si queda alguna de las `atLoad` conversaciones con algo sin leer. */
export const useUnread = (atLoad: number): boolean =>
  useSyncExternalStore(
    subscribe,
    () => atLoad > read,
    () => atLoad > 0,
  )
