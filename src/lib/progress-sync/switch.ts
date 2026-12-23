// Cambiar de personaje (PREM-1, S7: un conjunto de progreso por personaje). El navegador guarda
// el progreso de uno solo en `ta-web:progress`; cambiar es: parar el sincronizador, enviar a
// nombre del que se deja lo que tenga pendiente, traer todo lo del nuevo, poner eso en el
// navegador, atar el nuevo y volver a sincronizar. Si lo pendiente no sale (sin red) o el nuevo
// no se puede traer, no cambia nada y el que estaba sigue sincronizando. Lo carga con import()
// quien ofrece el selector, solo al elegir, así que no viaja a ninguna página.
import {
  readCharacters,
  writeCharacters,
  type Characters,
} from '@/lib/checklists/progress/character'
import { noteRecent } from '@/lib/checklists/progress/character-list'
import { PROGRESS_KEY, readProgress, writeProgress } from '@/lib/checklists/progress/store'

import { fromEntries } from './entries'
import { clearQueue, readQueue, readState, writeState, type SyncStorage } from './queue'
import { activeSync, relaunchSync } from './start'
import { captureUnsent, createPageSync, localCapturedAt } from './sync'
import { pullEntries, type FetchLike } from './transport'

export type SwitchOutcome =
  /** Ya es de ese personaje. */
  | 'ok'
  /** Era el que estaba. */
  | 'same'
  /** Lo pendiente del personaje que se deja no salió (sin red, servidor caído): nada cambió. */
  | 'unsaved'
  | 'leftOut'
  /** No se pudo traer el nuevo, o no es de esta cuenta: nada cambió. */
  | 'failed'
  /** El diálogo de importar está abierto o no hay sincronización: ahora no se puede. */
  | 'busy'

export interface SwitchDeps {
  storage?: SyncStorage
  fetch?: FetchLike
  win?: Pick<Window, 'dispatchEvent'>
}

/** Intentos de vaciar la cola: si mientras se envía se marca algo más, se envía también. */
const FLUSH_ROUNDS = 3

/** Envía lo pendiente a nombre del personaje atado. `true` si la cola quedó vacía. */
async function sendPending(storage: SyncStorage): Promise<boolean> {
  captureUnsent(storage)
  const sender = createPageSync(storage)
  for (let round = 0; round < FLUSH_ROUNDS && readQueue(storage).length > 0; round += 1) {
    const result = await sender.flush({ wait: true })
    if (result !== 'ok') break
  }
  return readQueue(storage).length === 0
}

export async function switchCharacter(id: string, deps: SwitchDeps = {}): Promise<SwitchOutcome> {
  let storage: SyncStorage
  try {
    storage = deps.storage ?? window.localStorage
  } catch {
    return 'busy'
  }
  const fetcher = deps.fetch ?? ((input, init) => window.fetch(input, init))
  const win = deps.win ?? window

  const state = readState(storage)
  if (state.pending || !activeSync()) return 'busy'
  const characters = readCharacters(storage)
  if (!characters?.list.some((c) => c.id === id)) return 'failed'
  if ((state.profile ?? characters.active) === id) return 'same'
  // Solo al cerrar sesión se decide qué hacer con las marcas que no se importaron.
  if (state.leftOut) return 'leftOut'

  // Desde aquí lo que se marque en esta pestaña ya no entra en la cola por su cuenta:
  // `sendPending` recoge lo marcado y lo envía al personaje que se deja.
  relaunchSync()
  if (!(await sendPending(storage))) {
    relaunchSync(storage)
    return 'unsaved'
  }
  const pulled = await pullEntries(fetcher, undefined, id)
  // Algo marcado (o encolado por otra pestaña) mientras se traía: aún no ha salido.
  if (pulled.status !== 'ok' || readQueue(storage).length > 0 || unsent(storage)) {
    relaunchSync(storage)
    return pulled.status === 'ok' ? 'unsaved' : 'failed'
  }

  const local = readProgress(storage)
  // Sin espacio en el navegador el progreso sigue siendo el de antes: atar el nuevo personaje
  // a él mandaría esas marcas a su nombre.
  if (!writeProgress(storage, { ...fromEntries(pulled.entries), migrated: local.migrated })) {
    relaunchSync(storage)
    return 'failed'
  }
  const capturedAt = localCapturedAt(storage)
  // El personaje al que se importó sigue apuntado: al volver a él, lo antiguo vuelve a poder pasar.
  const { importTarget } = readState(storage)
  writeState(storage, {
    v: 1,
    profile: id,
    ...(capturedAt && { capturedAt }),
    ...(importTarget && { importTarget }),
  })
  clearQueue(storage)
  // Antes de avisar a las islas: la lista que repintan ya los lleva arriba.
  noteRecent(storage, id, characters.active)
  const next: Characters = { ...characters, active: id }
  writeCharacters(storage, next)
  // Las islas de esta pestaña se repintan con esto; las de las demás, con el `storage` de verdad.
  win.dispatchEvent(new StorageEvent('storage', { key: PROGRESS_KEY }))
  relaunchSync(storage)
  return 'ok'
}

/** Si el navegador tiene marcas posteriores a lo ya apuntado (hechas mientras se cambiaba). */
function unsent(storage: SyncStorage): boolean {
  const since = readState(storage).capturedAt ?? 0
  return (localCapturedAt(storage) ?? 0) > since
}
