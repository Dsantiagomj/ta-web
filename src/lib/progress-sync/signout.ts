// Antes de cerrar sesión (PROG-7): se envía lo que falta y, solo si el servidor lo tiene todo, se
// borra el progreso de este navegador (los ordenadores compartidos no deben enseñar el de otra
// persona; DESIGN.md, Copy: «Al cerrar sesión borramos el progreso de este navegador; sigue
// guardado en tu cuenta»). `AccountButton` lo llama con `import()` al pulsar «Cerrar sesión» y,
// con su respuesta, hace la petición de salir y vuelve a cargar la página: enviar, borrar, salir,
// recargar, en ese orden. Un envío que falla no borra nada.
import { CHARACTER_KEY, readCharacters } from '@/lib/checklists/progress/character'
import { RECENT_CHARACTERS_KEY } from '@/lib/checklists/progress/character-list'
import { PROGRESS_KEY, readProgress } from '@/lib/checklists/progress/store'
import { plannerKey } from '@/lib/planner/client/state'
import { isAllSent, pushPlanners } from '@/lib/planner/client/sync'
import { getMe } from '@/lib/site/me'

import { forgetAccountTraces } from './account-traces'
import { toEntries, type SyncEntry } from './entries'
import { restoreGuest } from './guest'
import { startImport } from './imports'
import {
  LOCK_KEY,
  QUEUE_KEY,
  STATE_KEY,
  enqueue,
  readState,
  writeState,
  type SyncStorage,
} from './queue'
import { activeSync } from './start'
import { createPageSync, sendAll, type Sync } from './sync'
import type { FetchLike } from './transport'

/** Lo que elige el miembro cuando queda progreso fuera de su cuenta. */
export type SignOutChoice = 'import' | 'discard' | 'cancel'

export interface SignOutDeps {
  storage?: SyncStorage
  sync?: Sync
  /** Pregunta qué hacer con lo que se dejó fuera de la cuenta; sin ella no se borra nada. */
  ask?: () => Promise<SignOutChoice>
  /** Para enviar lo del planificador y empezar la importación de «Importarlo y salir»; sin él, el `fetch` de la página. */
  fetch?: FetchLike
}

/** Lo que se borra: el progreso, su cola, su estado, el préstamo de envío y los personajes con los últimos usados. */
const CLEARED = [PROGRESS_KEY, QUEUE_KEY, STATE_KEY, LOCK_KEY, CHARACTER_KEY, RECENT_CHARACTERS_KEY]

/** La importación que empezó «Importarlo y salir» en esta página, para sus reintentos. */
let signOutImport: string | undefined

/**
 * `true` si se puede cerrar sesión. Con la cola vacía tras enviar, borra el progreso del
 * navegador (el servidor lo tiene). Si no se pudo enviar por falta de red, de servidor o por
 * el límite de peticiones, devuelve `false` y no toca nada: salir ahora perdería lo no enviado.
 * Si la sesión ya había caducado (401), no hay cómo enviar: se sale sin borrar el progreso, para
 * no perder lo que solo está aquí.
 * Siempre que se sale, el resto de lo que dejó la cuenta se borra (account-traces.ts): también en
 * ese caso, porque quien pulsa «Cerrar sesión» eligió salir.
 */
export async function beforeSignOut(deps: SignOutDeps = {}): Promise<boolean | 'cancelled'> {
  const ready = await sendAndClear(deps)
  if (ready === true) await forgetAccountTraces()
  return ready
}

async function sendAndClear(deps: SignOutDeps): Promise<boolean | 'cancelled'> {
  let storage = deps.storage
  if (!storage) {
    try {
      storage = window.localStorage
    } catch {
      // Sin localStorage no hay progreso en el navegador que enviar ni borrar.
      return true
    }
  }
  // Primero lo del planificador: si no se puede enviar, el progreso sigue también en su sitio.
  // Sus personajes se miran antes de borrar la lista del navegador.
  const ids = [...charactersHere(storage), ...(await charactersOfSession())]
  const fetcher = deps.fetch ?? ((input, init) => fetch(input, init))
  if (!(await pushPlanners(storage, ids, fetcher))) return false
  const ready = await sendAndClearProgress(storage, deps)
  // Lo que el servidor no pudo guardar (la sesión caducó, un personaje de solo lectura) solo está
  // aquí y se queda.
  if (ready === true) {
    const sent = ids.filter((id) => isAllSent(storage, id))
    removeKeys(storage, sent.map(plannerKey))
  }
  return ready
}

/** Los personajes de la cuenta que apunta este navegador. */
function charactersHere(storage: SyncStorage): string[] {
  const ids = (readCharacters(storage)?.list ?? []).map(({ id }) => id)
  const bound = readState(storage).profile
  return bound ? [...ids, bound] : ids
}

/** Los que dice la sesión de la página, ya contestada: el navegador pudo perder los suyos. */
async function charactersOfSession(): Promise<string[]> {
  const me = await getMe()
  return me?.signedIn ? me.profiles.map(({ id }) => id) : []
}

async function sendAndClearProgress(
  storage: SyncStorage,
  deps: SignOutDeps,
): Promise<boolean | 'cancelled'> {
  // Con el diálogo de importar sin contestar, lo de este navegador no está en la cuenta: salir
  // no lo borra (se ofrecerá otra vez al entrar).
  if (readState(storage).pending) return true
  let unsaved: SyncEntry[] = []
  // La importación de esta salida: el envío la lleva aunque no haya cabido en el estado, y nunca la
  // de un intento anterior.
  let importId: string | undefined
  // Se dejó progreso fuera al importar: borrarlo sin avisar rompería lo que dice el diálogo.
  if (readState(storage).leftOut) {
    if (!deps.ask) return true
    const choice = await deps.ask()
    if (choice === 'cancel') return 'cancelled'
    if (choice === 'import') {
      // UX-02: va en una importación que se puede deshacer desde /cuenta/personaje. Sin poder
      // empezarla no se envía ni se borra nada; con la sesión caducada se sale sin borrar.
      // Un reintento tras un envío fallido sigue con la importación que empezó esta salida; una
      // que dejó el diálogo (quizá deshecha o caducada) no: se empieza otra.
      importId = readState(storage).importId
      let noted = true
      if (!importId || importId !== signOutImport) {
        const fetcher = deps.fetch ?? ((input, init) => fetch(input, init))
        const started = await startImport(fetcher, readState(storage).profile)
        // Con la sesión caducada, o en un personaje que no guarda sin Premium (el servidor no lo
        // guardaría), se sale sin enviar ni borrar: lo de este navegador se queda en él.
        if (started.status === 'session' || started.status === 'read-only') return true
        if (started.status === 'failed') return false
        // El estado se lee otra vez: otra pestaña pudo escribirlo mientras se esperaba al servidor.
        importId = started.id
        noted = writeState(storage, { ...readState(storage), importId })
        if (noted) signOutImport = importId
      }
      // Sin tocar lo marcado de la cola: «importar» apunta todo lo del navegador; el servidor
      // fusiona por la hora de cada entrada, así que reenviar lo que ya tiene no cambia nada.
      const everything = toEntries(readProgress(storage as Storage))
      // Sin la importación apuntada no va a la cola: otra pestaña lo enviaría fuera de ella.
      if (!noted || !enqueue(storage, everything)) unsaved = everything
    }
  }
  const sync = deps.sync ?? activeSync() ?? createPageSync(storage)

  // Lo marcado sin sincronizador (sin red al cargar, sesión caducada), lo que no cupo en la cola y
  // lo que se marque mientras se envía también tienen que salir antes de borrar.
  const { result, all, text } = await sendAll(storage, sync, unsaved, importId)
  // Sin poder leer el progreso no se sabe si salió: se sale sin borrarlo.
  if (result === 'stopped' || text === undefined) return all ? clear(storage, sync) : true
  return result === 'ok' && all ? clear(storage, sync) : false
}

function clear(storage: SyncStorage, sync: Sync): true {
  // Parada la sincronización, nada vuelve a apuntar en la cola lo que se borra.
  sync.stop()
  removeCleared(storage)
  return true
}

function removeKeys(storage: SyncStorage, keys: readonly string[]): void {
  for (const key of keys) {
    try {
      storage.removeItem(key)
    } catch {
      // Sin acceso a localStorage no hay nada que borrar.
    }
  }
}

function removeCleared(storage: SyncStorage): void {
  removeKeys(storage, CLEARED)
  // Lo que se apartó al entrar (UX-01) nunca fue de la cuenta: vuelve a ser lo del navegador.
  restoreGuest(storage)
}

/**
 * Borra lo de la cuenta de este navegador sin enviar nada antes. Es para cuando la cuenta ya no
 * existe (AUTH-11, borrar la cuenta): no hay a dónde enviarlo, y dejarlo enseñaría el progreso
 * de la cuenta borrada a quien use el navegador después. Para la salida normal, `beforeSignOut`.
 */
export async function clearLocalProgress(
  deps: { storage?: SyncStorage; sync?: Sync } = {},
): Promise<void> {
  let storage = deps.storage
  if (!storage) {
    try {
      storage = window.localStorage
    } catch {
      // Sin acceso a localStorage no hay progreso guardado que borrar.
      return
    }
  }
  // Parada la sincronización activa, nada vuelve a apuntar en la cola lo que se borra.
  ;(deps.sync ?? activeSync())?.stop()
  // Se leen antes de borrar `ta-web:character`, que dice cuáles son.
  const ids = charactersHere(storage)
  removeCleared(storage)
  // Lo del planificador de sus personajes también, y antes de esperar a nada: con la pestaña
  // cerrada a medias se quedaría. No va el de otra cuenta que usó este navegador ni la clave
  // suelta, lo guardado sin personaje, que no es de nadie.
  removeKeys(storage, ids.map(plannerKey))
  await forgetAccountTraces()
  // Los personajes los dice también la sesión de la página, ya contestada: un «Cerrar sesión en
  // todos» que falló borró los del navegador.
  removeKeys(storage, (await charactersOfSession()).map(plannerKey))
}
