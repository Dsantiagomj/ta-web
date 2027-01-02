// Lo de este navegador que no es de la cuenta (UX-01). La importación del primer inicio de sesión
// se ofrece una vez por cuenta: si ya se contestó en otro aparato, lo que hubiera aquí no se sube
// ni se ofrece solo. Se aparta en `ta-web:progress-guest`, el personaje se trae limpio y, al
// cerrar sesión (signout.ts), lo apartado vuelve a ser el progreso del navegador.
import { GUEST_KEY, PROGRESS_KEY } from '@/lib/browser-storage/keys'
import {
  readKey,
  readText,
  removeKey,
  writeKey,
  writeText,
  type StoredKey,
} from '@/lib/browser-storage/storage'
import { mergeProgress } from '@/lib/checklists/progress/merge'
import {
  emptyProgress,
  parseProgress,
  progressFormat,
  readProgress,
  updateProgress,
  type Progress,
} from '@/lib/checklists/progress/store'

import { toEntries } from './entries'
import type { SyncStorage } from './queue'

export { GUEST_KEY }
const guestKey: StoredKey<Progress> = { name: GUEST_KEY, ...progressFormat }

/**
 * Aparta el progreso del navegador y lo deja vacío (con lo migrado, para no volver a pasar lo
 * antiguo). Lo que ya estaba apartado se junta: de cada clave, lo más reciente. `false` si el
 * navegador no deja guardar; entonces todo queda como estaba.
 */
export function stashGuest(storage: SyncStorage): boolean {
  // Sin poder leerlo no se sabe si hay algo que apartar.
  if (readText(storage, PROGRESS_KEY) === undefined) return false
  const local = readProgress(storage)
  if (toEntries(local).length === 0) return true
  const undo = keepGuest(storage, local)
  if (!undo) return false
  const bare = ({ migrated }: Progress) => ({ ...emptyProgress(), migrated })
  if (updateProgress(storage, bare, { other: true })) return true
  // Sin el progreso vacío, lo apartado seguiría también en el navegador: se deshace. Si tampoco se
  // puede, es una copia: el progreso del navegador sigue intacto.
  undo()
  return false
}

/**
 * Aparta `left`, lo que el miembro dejó fuera de la cuenta, al pasar a otro personaje (switch.ts). No
 * toca el progreso del navegador. Devuelve cómo deshacerlo, o `null` si el navegador no deja.
 */
export function keepGuest(storage: SyncStorage, left: Progress): (() => void) | null {
  const before = readText(storage, GUEST_KEY)
  if (before === undefined) return null
  if (toEntries(left).length === 0) return () => {}
  const stash = before === null ? left : mergeProgress(parseProgress(before), left)
  if (writeKey(storage, guestKey, stash) !== 'ok') return null
  return () => {
    if (before === null) removeKey(storage, GUEST_KEY)
    else writeText(storage, GUEST_KEY, before)
  }
}

/** Devuelve lo apartado al progreso del navegador. Solo tras borrar lo de la cuenta. */
export function restoreGuest(storage: SyncStorage): void {
  const stash = readText(storage, GUEST_KEY)
  // Si no cabe donde el progreso, lo apartado se queda donde está.
  if (stash && writeText(storage, PROGRESS_KEY, stash) === 'ok') removeKey(storage, GUEST_KEY)
}

/** Lo apartado, o `null` sin nada que importar (UX-02: /cuenta/personaje lo ofrece). */
export function readGuest(storage: SyncStorage): Progress | null {
  const stash = readKey(storage, guestKey)
  return toEntries(stash).length > 0 ? stash : null
}

/**
 * Lo apartado ya está en la cuenta (UX-02): se olvida. Si fue al personaje de este navegador,
 * antes se junta con su progreso, para verlo sin esperar a traerlo (sus horas son antiguas y un
 * `pull` con `since` no lo traería).
 */
export function settleGuest(storage: SyncStorage, intoLocal: boolean): void {
  const stash = readGuest(storage)
  // Primero se olvida: con el almacenamiento lleno, lo apartado deja el sitio que necesita la
  // mezcla. Si aun así no cabe, ya está en la cuenta y llega con la próxima traída completa.
  removeKey(storage, GUEST_KEY)
  if (stash && intoLocal) updateProgress(storage, (local) => mergeProgress(local, stash))
}
