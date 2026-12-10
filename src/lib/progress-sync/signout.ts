// Antes de cerrar sesión (PROG-7): se envía lo que falta y, solo si el servidor lo tiene todo, se
// borra el progreso de este navegador (los ordenadores compartidos no deben enseñar el de otra
// persona; DESIGN.md, Copy: «Al cerrar sesión borramos el progreso de este navegador; sigue
// guardado en tu cuenta»). `AccountButton` lo llama con `import()` al pulsar «Cerrar sesión» y,
// con su respuesta, hace la petición de salir y vuelve a cargar la página: enviar, borrar, salir,
// recargar, en ese orden. Un envío que falla no borra nada.
import { PROGRESS_KEY } from '@/lib/checklists/progress/store'

import { LOCK_KEY, QUEUE_KEY, STATE_KEY, readQueue, readState, type SyncStorage } from './queue'
import { activeSync } from './start'
import { captureUnsent, createPageSync, type Sync } from './sync'

export interface SignOutDeps {
  storage?: SyncStorage
  sync?: Sync
}

/** Lo que se borra: el progreso, su cola, su estado y el préstamo de envío. */
const CLEARED = [PROGRESS_KEY, QUEUE_KEY, STATE_KEY, LOCK_KEY]

/**
 * `true` si se puede cerrar sesión. Con la cola vacía tras enviar, borra el progreso del
 * navegador (el servidor lo tiene). Si no se pudo enviar por falta de red, de servidor o por
 * el límite de peticiones, devuelve `false` y no toca nada: salir ahora perdería lo no enviado.
 * Si la sesión ya había caducado (401), no hay cómo enviar: se sale sin borrar nada, para no
 * perder lo que solo está aquí.
 */
export async function beforeSignOut(deps: SignOutDeps = {}): Promise<boolean> {
  let storage = deps.storage
  if (!storage) {
    try {
      storage = window.localStorage
    } catch {
      // Sin localStorage no hay progreso en el navegador que enviar ni borrar.
      return true
    }
  }
  // Con el diálogo de importar sin contestar, lo de este navegador no está en la cuenta: salir
  // no lo borra (se ofrecerá otra vez al entrar).
  if (readState(storage).pending) return true
  const sync =
    deps.sync ??
    activeSync() ??
    createPageSync(storage)

  // Lo marcado sin sincronizador (sin red al cargar, sesión caducada) también tiene que salir
  // antes de borrar: si no, la cola vacía diría que el servidor ya lo tiene.
  captureUnsent(storage)
  // Lo que se marque mientras se envía también sale: se repite hasta ver la cola vacía.
  for (let attempt = 0; attempt < 3; attempt++) {
    const result = await sync.flush({ wait: true })
    if (result === 'stopped') return readQueue(storage).length === 0 ? clear(storage, sync) : true
    if (result !== 'ok') return false
    if (readQueue(storage).length === 0) return clear(storage, sync)
  }
  return false
}

function clear(storage: SyncStorage, sync: Sync): true {
  // Parada la sincronización, nada vuelve a apuntar en la cola lo que se borra.
  sync.stop()
  for (const key of CLEARED) {
    try {
      storage.removeItem(key)
    } catch {
      // Sin acceso a localStorage no hay nada que borrar.
    }
  }
  return true
}
