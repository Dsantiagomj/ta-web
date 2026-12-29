'use client'

import { useEffect } from 'react'

import { PROGRESS_EVENT, PROGRESS_KEY } from '@/lib/browser-storage/keys'
import { localStore, readText } from '@/lib/browser-storage/storage'

import { startFinder } from './finder/finder-ui'
import { startTeam } from './team/team-ui'
import { startWindows } from './windows/windows-ui'

/** Lo que puede traer progreso: esta página, otra pestaña o volver con atrás. */
const WAKES = [PROGRESS_EVENT, 'storage', 'pageshow']

/**
 * La isla del índice /checklists: abre las ventanas (windows-ui.ts), cambia de Dofus en el buscador
 * (finder-ui.ts) y de vista en el mapa del equipo (team-ui.ts) y, cuando el navegador tiene progreso, dice por dónde vas en cada una
 * (progress-ui.ts, con import(): el motor y lo que pide no viajan a quien no ha marcado nada). Si el
 * progreso aparece después, aquí, en otra pestaña o al volver con atrás, arranca entonces. Sin ella
 * queda abierta la primera y las demás son enlaces.
 */
export function ChecklistsIsland() {
  // El DOM que pinta el servidor, los eventos del puntero y de la ventana, y localStorage.
  useEffect(() => {
    const list = document.querySelector<HTMLElement>('main [data-windows]')
    if (!list) return
    const windows = startWindows(list)
    const finder = document.querySelector<HTMLElement>('main [data-finder]')
    const stopFinder = finder && startFinder(finder)
    const storage = localStore()
    const team = document.querySelector<HTMLElement>('main [data-team]')
    const stopTeam = team && startTeam(team, list, storage)
    let stopProgress: (() => void) | undefined
    let starting = false
    let cancelled = false
    const stopWaiting = () => {
      for (const name of WAKES) window.removeEventListener(name, start)
    }
    const start = () => {
      if (starting || !storage || !readText(storage, PROGRESS_KEY)) return
      starting = true
      stopWaiting()
      import('./windows/progress-ui')
        .then(({ fetchPosterModels, lastWindow, startProgress }) => {
          if (cancelled) return
          const last = lastWindow(list, storage)
          if (last) windows.suggest(last)
          stopProgress = startProgress(list, { storage, loadModels: fetchPosterModels })
        })
        .catch((error: unknown) => console.error(error))
    }
    // Sin follow.ts, que traería el progreso entero a quien no ha marcado nada.
    for (const name of WAKES) window.addEventListener(name, start)
    start()
    return () => {
      cancelled = true
      stopWaiting()
      windows.stop()
      stopFinder?.()
      stopTeam?.()
      stopProgress?.()
    }
  }, [])
  return null
}
