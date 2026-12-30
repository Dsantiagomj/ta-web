// Cuándo hace falta juntar lo que cada checklist guardó aparte (join.ts): solo si hay algo así en el
// navegador. Casi nunca lo hay con Premium, y sin esto el motor bajaría en cada visita.
import { PROGRESS_EVENT, PROGRESS_KEY, SHARED_UNTIL_KEY } from '@/lib/browser-storage/keys'
import { readText } from '@/lib/browser-storage/storage'

import type { SyncStorage } from './queue'

/**
 * Junta lo guardado aparte, ahora y cuando llegue: de otro aparato o de otro personaje viene después.
 * Una clave aparte es «<ID de la checklist>:<misión>» (checklists/progress/apart.ts). Devuelve cómo
 * dejarlo.
 */
export function joinWhenApart(storage: SyncStorage): () => void {
  const off = new AbortController()
  let busy = false
  const wanted = () =>
    !off.signal.aborted &&
    // Otra pestaña ya sabe que Premium se acabó (`applyPremium`): esta se abrió antes y no lo ha visto.
    !readText(storage, SHARED_UNTIL_KEY) &&
    /"\d+:-?\d+":/.test(readText(storage, PROGRESS_KEY) ?? '')
  const look = async () => {
    if (busy || !wanted()) return
    busy = true
    try {
      const [{ hasApart, joinApart }, { activeSync }] = await Promise.all([
        import('./join'),
        import('./start'),
      ])
      if (!hasApart(storage)) return
      // Primero, lo de los demás aparatos: con todo delante, da igual cuál junte antes. Sin red, lo de aquí.
      const sync = activeSync()
      await sync?.flush({ wait: true })
      await sync?.pull()
      if (wanted()) joinApart(storage)
    } catch (error) {
      // El trozo no llegó: se intenta con el siguiente cambio.
      console.error(error)
    } finally {
      busy = false
    }
  }
  for (const wake of [PROGRESS_EVENT, 'pageshow'])
    window.addEventListener(wake, () => void look(), off)
  // De otra pestaña, solo el progreso: su turno para enviar también se apunta ahí, y se despertarían la
  // una a la otra sin parar.
  window.addEventListener(
    'storage',
    ({ key }) => void ((key ?? PROGRESS_KEY) === PROGRESS_KEY && look()),
    off,
  )
  void look()
  return () => off.abort()
}
