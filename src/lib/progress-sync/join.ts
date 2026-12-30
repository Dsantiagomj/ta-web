// Con Premium las checklists se comparten: lo que cada una guardó aparte mientras no lo había
// (../checklists/progress/join.ts) pasa a ser de todas. Lo pide la sesión Premium en cualquier página,
// cada vez que hay algo así (when-apart.ts).
import { joinAll } from '@/lib/checklists/progress/join'
import { followProgress } from '@/lib/checklists/progress/follow'
import { updateProgress } from '@/lib/checklists/progress/store'

import { changedEntries } from './entries'
import { enqueue, readState, writeState, type SyncStorage } from './queue'
import { localCapturedAt } from './sync'

/** Junta lo que haya. Repetirlo sin nada nuevo no escribe. */
export function joinApart(storage: SyncStorage): void {
  const { profile, leftOut, capturedAt = 0 } = readState(storage)
  // Sin un personaje atado, lo de este navegador espera al diálogo de importar (start.ts).
  if (!profile) return
  if (leftOut) return joinHere(storage, capturedAt)
  const live = followProgress(storage, () => {})
  const before = live.progress
  // A la cola desde aquí: lleva horas de antes, que sin el sincronizador en marcha darían por enviadas.
  if (live.update(joinAll)) enqueue(storage, changedEntries(before, live.progress))
  live.stop()
}

/**
 * Aquí se eligió no subir algo de lo que hay (`leftOut`), y juntarlo lo subiría: se junta solo en este
 * navegador. Lo que la cuenta sí tiene lo junta cada aparato por su lado, con el mismo resultado.
 */
function joinHere(storage: SyncStorage, capturedAt: number): void {
  const sent = (localCapturedAt(storage) ?? 0) <= capturedAt
  if (!updateProgress(storage, joinAll, { quiet: true }) || !sent) return
  // Juntar adelanta alguna hora un milisegundo: que no parezca marcado después de elegir.
  const latest = localCapturedAt(storage) ?? 0
  if (latest > capturedAt) writeState(storage, { ...readState(storage), capturedAt: latest })
}
