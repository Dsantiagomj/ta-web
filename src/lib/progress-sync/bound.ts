// El personaje de este navegador (el que tiene atado la sincronización), para quien cambia su
// progreso por la API sin pasar por la cola.
import { localStore } from '@/lib/browser-storage/storage'

import { readState } from './queue'

export const boundProfile = (): string | undefined => {
  const storage = localStore()
  return storage ? readState(storage).profile : undefined
}

/** Si el que cambió es el de este navegador, trae ya lo suyo: las páginas lo leen de aquí. */
export function pullIfBound(profile: string): void {
  if (profile !== boundProfile()) return
  void import('./start').then(({ activeSync }) => activeSync()?.pull())
}
