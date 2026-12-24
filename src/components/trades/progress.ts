// Lo que un intercambio cambia en la lista del Ocre de quien confirma o deshace. Lo cuenta el
// servidor, con lo que tiene guardado, y aquí se mezcla con lo de este navegador como cualquier otra
// sincronización (src/lib/progress-sync).
import { call } from '@/components/game/comments/call'
import { pageStorage } from '@/lib/browser-storage/storage'
import { commitProgress, updateProgress, type Progress } from '@/lib/checklists/progress/store'
import { mergeProgress } from '@/lib/checklists/progress/merge'
import { changedEntries, fromEntries } from '@/lib/progress-sync/entries'
import { readState } from '@/lib/progress-sync/queue'

import type { WriteAnswer } from './types'

const activeSync = () =>
  import('@/lib/progress-sync/start').then(
    (m) => m.activeSync(),
    () => undefined,
  )

/** Envía lo marcado que aún no salió: el servidor decide y cuenta con lo que tiene. */
export const sendProgress = async (): Promise<void> => {
  await (await activeSync())?.flush({ wait: true })
}

/** Sin saber si se guardó, trae lo del servidor: su lista es la que vale. */
export const pullProgress = async (): Promise<void> => {
  await (await activeSync())?.pull()
}

/** Las almas de otro personaje de la cuenta, que este navegador no tiene; `null` si no se pudo. */
export const readProgressOf = async (profile: string): Promise<Progress | null> => {
  const query = new URLSearchParams({ profile, kind: 'soul' })
  const { status, data } = await call<{ entries: unknown[] }>(`/api/progress?${query}`)
  return status === 200 && data ? fromEntries(data.entries) : null
}

/** Mezcla lo que cambió, si es del personaje que tiene este navegador; el de otro ya está en la cuenta. */
export function applyProgress(progress: WriteAnswer['progress']): void {
  if (!progress || progress.entries.length === 0) return
  commitProgress(() => {
    if (readState(pageStorage).profile !== progress.profile) return
    updateProgress(pageStorage, (local) => {
      const merged = mergeProgress(local, fromEntries(progress.entries))
      // Lo que se trajo de las listas antiguas es de este navegador, no de la cuenta.
      return changedEntries(local, merged).length > 0
        ? { ...merged, migrated: local.migrated }
        : local
    })
  })
}
