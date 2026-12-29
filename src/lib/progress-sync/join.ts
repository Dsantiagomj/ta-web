// Con Premium las checklists se comparten: lo que cada una guardó aparte mientras no lo había
// (../checklists/progress/join.ts) pasa a ser de todas. Lo pide la sesión Premium en cualquier página,
// cada vez que hay algo así (when-apart.ts).
import { joinAll } from '@/lib/checklists/progress/join'
import { followProgress } from '@/lib/checklists/progress/follow'

import { changedEntries } from './entries'
import { enqueue, readState, type SyncStorage } from './queue'

/** Junta lo que haya. Repetirlo sin nada nuevo no escribe. */
export function joinApart(storage: SyncStorage): void {
  // Sin un personaje atado, lo de este navegador espera al diálogo de importar (start.ts).
  if (!readState(storage).profile) return
  const live = followProgress(storage, () => {})
  const before = live.progress
  // A la cola desde aquí: lleva horas de antes, que sin el sincronizador en marcha darían por enviadas.
  if (live.update(joinAll)) enqueue(storage, changedEntries(before, live.progress))
  live.stop()
}
