// Lo de este navegador que no es de la cuenta (UX-01). La importación del primer inicio de sesión
// se ofrece una vez por cuenta: si ya se contestó en otro aparato, lo que hubiera aquí no se sube
// ni se ofrece solo. Se aparta en `ta-web:progress-guest`, el personaje se trae limpio y, al
// cerrar sesión (signout.ts), lo apartado vuelve a ser el progreso del navegador.
import { mergeProgress } from '@/lib/checklists/progress/merge'
import {
  PROGRESS_KEY,
  emptyProgress,
  parseProgress,
  readProgress,
  writeProgress,
  type Progress,
} from '@/lib/checklists/progress/store'

import { toEntries } from './entries'
import type { SyncStorage } from './queue'

export const GUEST_KEY = 'ta-web:progress-guest'

/**
 * Aparta el progreso del navegador y lo deja vacío (con lo migrado, para no volver a pasar lo
 * antiguo). Lo que ya estaba apartado se junta: de cada clave, lo más reciente. `false` si el
 * navegador no deja guardar; entonces todo queda como estaba.
 */
export function stashGuest(storage: SyncStorage): boolean {
  const local = readProgress(storage)
  if (toEntries(local).length === 0) return true
  let before: string | null
  try {
    before = storage.getItem(GUEST_KEY)
  } catch {
    return false
  }
  const stash = before === null ? local : mergeProgress(parseProgress(before), local)
  try {
    storage.setItem(GUEST_KEY, JSON.stringify(stash))
  } catch {
    return false
  }
  if (writeProgress(storage, { ...emptyProgress(), migrated: local.migrated })) return true
  // Sin el progreso vacío, lo apartado seguiría también en el navegador: se deshace.
  try {
    if (before === null) storage.removeItem(GUEST_KEY)
    else storage.setItem(GUEST_KEY, before)
  } catch {
    // Lo apartado es una copia: el progreso del navegador sigue intacto.
  }
  return false
}

/** Devuelve lo apartado al progreso del navegador. Solo tras borrar lo de la cuenta. */
export function restoreGuest(storage: SyncStorage): void {
  try {
    const stash = storage.getItem(GUEST_KEY)
    if (stash === null) return
    storage.setItem(PROGRESS_KEY, stash)
    storage.removeItem(GUEST_KEY)
  } catch {
    // Sin localStorage no hay nada que devolver; lo apartado se queda donde está.
  }
}

/** Lo apartado, o `null` sin nada que importar (UX-02: /cuenta/personaje lo ofrece). */
export function readGuest(storage: SyncStorage): Progress | null {
  try {
    const stash = parseProgress(storage.getItem(GUEST_KEY))
    return toEntries(stash).length > 0 ? stash : null
  } catch {
    return null
  }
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
  try {
    storage.removeItem(GUEST_KEY)
  } catch {
    // Sin localStorage no queda nada apartado que olvidar.
  }
  if (stash && intoLocal) writeProgress(storage, mergeProgress(readProgress(storage), stash))
}
