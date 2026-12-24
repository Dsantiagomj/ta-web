// Cuántas almas se tienen, según el progreso de este navegador (src/lib/checklists/progress/follow.ts).
// Lo siguen el panel y la página; el botón y las tarjetas leen lo que ya pintó la lista (souls-shown.ts).
import { useSyncExternalStore } from 'react'

import { pageStorage } from '@/lib/browser-storage/storage'
import {
  followProgress,
  type ProgressChange,
  type ProgressView,
} from '@/lib/checklists/progress/follow'
import { emptyProgress, type Progress } from '@/lib/checklists/progress/store'

const watching = new Set<() => void>()
const EMPTY = emptyProgress()
let view: ProgressView | undefined

const paint = () => watching.forEach((run) => run())

function subscribe(run: () => void): () => void {
  watching.add(run)
  view ??= followProgress(pageStorage, paint)
  return () => {
    watching.delete(run)
    if (watching.size > 0) return
    view?.stop()
    view = undefined
  }
}

const now = (): Progress => (view ??= followProgress(pageStorage, paint)).progress

/** El progreso de ahora: el mismo objeto mientras nada cambie. */
export const useProgress = (): Progress => useSyncExternalStore(subscribe, now, () => EMPTY)

/** Cambia lo guardado con lo que hay en ese momento; `false` si el navegador no dejó. */
export function changeProgress(change: ProgressChange): boolean {
  now()
  const saved = view!.update(change)
  // La vista solo avisa de lo que cambian los demás.
  paint()
  return saved
}
