// Con Premium las checklists se comparten: lo que cada una guardó aparte mientras no lo había
// (../checklists/progress/join.ts) pasa a ser de todas. Lo pide la sesión Premium en cualquier página,
// cada vez que hay algo así (when-apart.ts).
import { joinAll } from '@/lib/checklists/progress/join'
import { followProgress } from '@/lib/checklists/progress/follow'
import { readProgress, updateProgress } from '@/lib/checklists/progress/store'

import { changedEntries } from './entries'
import { enqueue, readState, writeState, type SyncStorage } from './queue'
import { captureUnsent } from './sync'

/** Si queda algo por juntar. Lo ya juntado deja su rastro, y con él no hay nada que hacer. */
export function hasApart(storage: SyncStorage): boolean {
  const progress = readProgress(storage)
  return joinAll(progress) !== progress
}

/** Junta lo que haya. Repetirlo sin nada nuevo no escribe. */
export function joinApart(storage: SyncStorage): void {
  const { profile, leftOut } = readState(storage)
  // Sin un personaje atado, lo de este navegador espera al diálogo de importar (start.ts).
  if (!profile) return
  if (leftOut) {
    // Aquí se eligió no subir algo de lo que hay, y juntarlo lo subiría: se junta solo en este navegador.
    // Lo que falta por enviar va antes a la cola, sin juntar; si no cabe, otra vez será. Lo que la cuenta
    // tiene lo junta cada aparato por su lado, con el mismo resultado.
    if (!hasApart(storage) || captureUnsent(storage).length) return
    // Todo lo que hay es de hasta `capturedAt`, y juntar adelanta como mucho un milisegundo: con él ya
    // dado por enviado, nada de esto sale. Si no se puede apuntar, no se junta.
    const state = readState(storage)
    if (!writeState(storage, { ...state, capturedAt: (state.capturedAt ?? 0) + 1 })) return
    updateProgress(storage, joinAll, { quiet: true })
    return
  }
  const live = followProgress(storage, () => {})
  const before = live.progress
  // A la cola desde aquí: lleva horas de antes, que sin el sincronizador en marcha darían por enviadas.
  if (live.update(joinAll)) enqueue(storage, changedEntries(before, live.progress))
  live.stop()
}
