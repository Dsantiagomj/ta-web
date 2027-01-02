// Cambiar de personaje (PREM-1, S7: un conjunto de progreso por personaje). El navegador guarda
// el progreso de uno solo en `ta-web:progress`; cambiar es: parar el sincronizador, enviar a
// nombre del que se deja lo que tenga pendiente, traer todo lo del nuevo, poner eso en el
// navegador, atar el nuevo y volver a sincronizar. Si lo pendiente no sale (sin red) o el nuevo
// no se puede traer, no cambia nada y el que estaba sigue sincronizando. Lo carga con import()
// quien ofrece el selector, solo al elegir, así que no viaja a ninguna página.
import { localStore } from '@/lib/browser-storage/storage'
import { readCharacters, writeCharacters } from '@/lib/checklists/progress/character'
import { noteRecent } from '@/lib/checklists/progress/character-list'
import { joinAll } from '@/lib/checklists/progress/join'
import { mergeProgress } from '@/lib/checklists/progress/merge'
import {
  commitProgress,
  onProgressWrite,
  parseProgress,
  readProgress,
  updateProgress,
  type Progress,
} from '@/lib/checklists/progress/store'

import { changedEntries, fromEntries, toEntries, type SyncEntry } from './entries'
import { keepGuest } from './guest'
import { clearQueue, readQueue, readState, writeState, type SyncStorage } from './queue'
import { activeSync, relaunchSync, whileChanging } from './start'
import { createPageSync, localCapturedAt, progressText, sendAll } from './sync'
import { pullEntries, type FetchLike } from './transport'

export type SwitchOutcome =
  /** Ya es de ese personaje. */
  | 'ok'
  /** Era el que estaba. */
  | 'same'
  /** Lo pendiente del personaje que se deja no salió (sin red, servidor caído): nada cambió. */
  | 'unsaved'
  /** No se pudo traer el nuevo, o no es de esta cuenta: nada cambió. */
  | 'failed'
  /**
   * Lo del nuevo no cabe en este navegador: nada cambió. Lo pendiente que estaba guardado ya se
   * envió, pero no asegura que la cuenta lo tenga todo: una marca que no se pudo ni guardar, o algo
   * que el servidor no admitió, no está en ella.
   */
  | 'full'
  /** El diálogo de importar está abierto o no hay sincronización: ahora no se puede. */
  | 'busy'

export interface SwitchDeps {
  storage?: SyncStorage
  fetch?: FetchLike
}

const noTime = (entry: SyncEntry) => JSON.stringify({ ...entry, at: 0 })

/**
 * Lo de `local` que la cuenta no tiene, con lo migrado. Lo que cada checklist guardó aparte pudo
 * juntarse ya en este navegador y no en la cuenta (join.ts): eso sí lo tiene. Con otra hora, también:
 * el servidor recorta las de un reloj adelantado.
 */
function notIn(local: Progress, entries: SyncEntry[]): Progress {
  const account = fromEntries(entries)
  const left = [account, joinAll(account)].reduce((rest, known) => {
    const has = new Set(toEntries(known).map(noTime))
    const newer = changedEntries(known, mergeProgress(known, rest))
    return fromEntries(newer.filter((entry) => !has.has(noTime(entry))))
  }, local)
  return { ...left, migrated: local.migrated }
}

export const switchCharacter = (id: string, deps: SwitchDeps = {}): Promise<SwitchOutcome> =>
  whileChanging(change(id, deps))

async function change(id: string, deps: SwitchDeps): Promise<SwitchOutcome> {
  const storage = deps.storage ?? localStore()
  if (!storage) return 'busy'
  const fetcher = deps.fetch ?? ((input, init) => window.fetch(input, init))

  const state = readState(storage)
  const running = activeSync()
  if (state.pending || !running) return 'busy'
  const characters = readCharacters(storage)
  if (!characters?.list.some((c) => c.id === id)) return 'failed'
  const leaving = state.profile ?? characters.active
  if (leaving === id) return 'same'

  // Desde aquí lo que se marque en esta pestaña ya no entra en la cola por su cuenta:
  // `sendAll` recoge lo marcado y lo envía al personaje que se deja.
  relaunchSync()
  // Lo que se marque mientras tanto y no quepa en el navegador no está en ningún otro sitio.
  // Es del personaje que había al marcarlo: otra pestaña pudo cambiarlo también.
  let late: SyncEntry[] = []
  let lateOf = state.profile
  const unhook = onProgressWrite((before, after, _written, saved) => {
    if (saved) return
    const { profile } = readState(storage)
    if (profile !== lateOf) late = []
    lateOf = profile
    late.push(...changedEntries(parseProgress(before), parseProgress(after)))
  })
  const sender = createPageSync(storage)
  /** Nada cambió: el que estaba vuelve a sincronizar, con lo que solo sabía esta pestaña. */
  const resume = () => {
    unhook()
    const same = readState(storage).profile === lateOf
    relaunchSync(storage, [...sender.unsaved, ...(same ? late : [])])
  }
  const sent = await sendAll(storage, sender, running.unsaved)
  if (!sent.all) {
    resume()
    return 'unsaved'
  }
  // Con algo que no se importó, hace falta saber qué tiene la cuenta para apartar solo lo demás.
  const known = state.leftOut && (await pullEntries(fetcher, undefined, leaving))
  if (known && known.status !== 'ok') {
    resume()
    return 'failed'
  }
  const pulled = await pullEntries(fetcher, undefined, id)
  // Algo marcado (o encolado por otra pestaña) mientras se traía: aún no ha salido.
  if (
    pulled.status !== 'ok' ||
    late.length > 0 ||
    readQueue(storage).length > 0 ||
    progressText(storage) !== sent.text
  ) {
    resume()
    return pulled.status === 'ok' ? 'unsaved' : 'failed'
  }

  // Las islas de esta pestaña se repintan una vez, con todo ya escrito.
  const saved = commitProgress(() => {
    // Sin espacio en el navegador el progreso sigue siendo el de antes: atar el nuevo personaje
    // a él mandaría esas marcas a su nombre.
    const before = readProgress(storage)
    const next = fromEntries(pulled.entries)
    // Lo que no se importó se aparta (guest.ts): vuelve al cerrar sesión, y /cuenta/personaje lo ofrece.
    const release = known ? keepGuest(storage, notIn(before, known.entries)) : () => {}
    if (!release) return false
    if (!updateProgress(storage, ({ migrated }) => ({ ...next, migrated }), { other: true })) {
      release()
      return false
    }
    const capturedAt = localCapturedAt(storage)
    // El personaje al que se importó sigue apuntado: al volver a él, lo antiguo vuelve a poder pasar.
    const { importTarget } = readState(storage)
    const bound = writeState(storage, {
      v: 1,
      profile: id,
      ...(capturedAt && { capturedAt }),
      ...(importTarget && { importTarget }),
    })
    // Lo mismo al revés: lo del nuevo se quedaría a nombre del que estaba. Vuelve lo de antes.
    if (!bound) {
      // Si tampoco cabe, lo apartado es la única copia de lo que no se importó.
      if (updateProgress(storage, () => before, { other: true })) release()
      return false
    }
    clearQueue(storage)
    // Antes de avisar a las islas: la lista que repintan ya los lleva arriba.
    noteRecent(storage, id, characters.active)
    writeCharacters(storage, { ...characters, active: id })
    return true
  })
  if (!saved) {
    resume()
    return 'full'
  }
  unhook()
  relaunchSync(storage)
  return 'ok'
}
