// Cuándo hace falta juntar lo que cada checklist guardó aparte (join.ts): solo si hay algo así en el
// navegador. Casi nunca lo hay con Premium, y sin esto el motor bajaría en cada visita.
import { PROGRESS_EVENT, PROGRESS_KEY } from '@/lib/browser-storage/keys'
import { readText } from '@/lib/browser-storage/storage'

import type { SyncStorage } from './queue'

/**
 * Junta lo guardado aparte, ahora y cuando llegue: de otro aparato o de otro personaje viene después.
 * Una clave aparte es «<ID de la checklist>:<misión>» (checklists/progress/apart.ts). Devuelve cómo
 * dejarlo.
 */
export function joinWhenApart(storage: SyncStorage): () => void {
  const off = new AbortController()
  const look = () => {
    if (!/"\d+:-?\d+":/.test(readText(storage, PROGRESS_KEY) ?? '')) return
    void import('./join').then((m) => off.signal.aborted || m.joinApart(storage))
  }
  for (const wake of [PROGRESS_EVENT, 'storage', 'pageshow'])
    window.addEventListener(wake, look, off)
  look()
  return () => off.abort()
}
