'use client'

import { useEffect } from 'react'

import { startTilt } from '@/components/ui/tilt'
import { PROGRESS_EVENT } from '@/lib/browser-storage/keys'
import { localStore } from '@/lib/browser-storage/storage'

import { hasProgress } from './posters-ui'

/** Lo que puede traer progreso: esta página, otra pestaña o volver con atrás. */
const WAKES = [PROGRESS_EVENT, 'storage', 'pageshow']

/**
 * La isla del índice /checklists: la inclinación hacia el ratón (ui/tilt.ts) y, cuando el
 * navegador tiene progreso, el porcentaje de cada cartel (poster-progress-ui.ts, con import():
 * el motor y lo que pide no viajan a quien no ha marcado nada). Si el progreso aparece después,
 * aquí, en otra pestaña o al volver con atrás, arranca entonces. Sin ella los carteles se ven igual,
 * sin porcentaje ni inclinación.
 */
export function ChecklistPostersIsland() {
  // El DOM que pinta el servidor, los eventos del puntero y de la ventana, y localStorage.
  useEffect(() => {
    const stopTilt = startTilt(document, window.matchMedia('(prefers-reduced-motion: reduce)'))
    const storage = localStore()
    let stopProgress: (() => void) | undefined
    let starting = false
    let cancelled = false
    const stopWaiting = () => {
      for (const name of WAKES) window.removeEventListener(name, start)
    }
    const start = () => {
      if (starting || !storage || !hasProgress(storage)) return
      starting = true
      stopWaiting()
      import('./poster-progress-ui')
        .then(({ fetchPosterModels, startProgress }) => {
          if (cancelled) return
          stopProgress = startProgress(document, {
            storage,
            loadModels: fetchPosterModels,
          })
        })
        .catch((error: unknown) => console.error(error))
    }
    // Sin follow.ts, que traería el progreso entero a quien no ha marcado nada.
    for (const name of WAKES) window.addEventListener(name, start)
    start()
    return () => {
      cancelled = true
      stopWaiting()
      stopTilt()
      stopProgress?.()
    }
  }, [])
  return null
}
