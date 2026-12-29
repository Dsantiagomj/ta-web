// Con Premium las checklists se comparten: lo que cada una guardó aparte mientras no lo había
// (../checklists/progress/apart.ts) pasa a ser de todas. Lo arranca la sesión Premium en cualquier
// página, y sigue el progreso porque lo de otro aparato o de otro personaje llega después.
import { joinAll } from '@/lib/checklists/progress/apart'
import { followProgress } from '@/lib/checklists/progress/follow'

import { changedEntries } from './entries'
import { enqueue, readState, type SyncStorage } from './queue'

/** Junta lo que haya y lo que llegue. Devuelve cómo dejarlo. */
export function startJoin(storage: SyncStorage): () => void {
  const join = () => {
    // Sin un personaje atado, lo de este navegador espera al diálogo de importar (start.ts).
    if (!readState(storage).profile) return
    live.refresh()
    const before = live.progress
    // A la cola desde aquí: lleva horas de antes, que sin el sincronizador en marcha darían por enviadas.
    if (live.update(joinAll)) enqueue(storage, changedEntries(before, live.progress))
  }
  const live = followProgress(storage, join)
  join()
  return () => live.stop()
}
