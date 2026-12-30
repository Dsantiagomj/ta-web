// El arranque de la sincronización (PROG-5, PROG-6). `AccountButton` lo carga con `import()` cuando
// /api/me dice que hay sesión y le pasa esa respuesta; con las cuentas apagadas o sin sesión, este
// módulo no se pide nunca (el presupuesto de las páginas es de 155 KB y las guías van justas).
//
// La primera vez que un perfil entra en este navegador (`ta-web:progress-sync` no lo tiene), si
// hay progreso o claves antiguas, no se envía ni se trae nada: se abre el diálogo de importar y
// la sincronización arranca cuando el miembro elige (S7: nada se escribe antes de confirmar).
// El diálogo se ofrece una vez por cuenta (UX-01): si /api/me dice `importOffered`, lo del
// navegador se aparta en vez de ofrecerse.
// `show` pinta el diálogo en el árbol de React de quien llama (`AccountButton`).
import type { ReactNode } from 'react'

import { localStore } from '@/lib/browser-storage/storage'
import { charactersOf, writeCharacters } from '@/lib/checklists/progress/character'
import { commitProgress } from '@/lib/checklists/progress/store'
import { pushPlanners } from '@/lib/planner/client/sync'

import type { SyncEntry } from './entries'
import { stashGuest } from './guest'
import { findLocal } from './import'
import { importOffered } from './offer'
import { clearQueue, readState, writeState, type SyncStorage } from './queue'
import { createPageSync, localCapturedAt, type Sync } from './sync'

let active: Sync | undefined
let starting = false

let changing: Promise<unknown> | undefined

/** Mientras dura `change` (cambiar de personaje) esta pestaña no sincroniza: cerrar sesión espera. */
export function whileChanging<T>(change: Promise<T>): Promise<T> {
  // Con el que ya hubiera en marcha: un segundo intento acaba enseguida, sin hacer nada.
  changing = Promise.allSettled([changing, change])
  return change
}
export const settled = () => changing

/** El sincronizador en marcha en esta pestaña, si lo hay. */
export const activeSync = () => active

export interface ProfileRef {
  id: string
  name: string
}

/** El perfil por defecto de la respuesta de /api/me: el primero, que es el que sirve el servidor. */
export function defaultProfile(me: unknown): ProfileRef | undefined {
  const profiles = (me as { profiles?: unknown } | null)?.profiles
  if (!Array.isArray(profiles)) return undefined
  const found = profiles.find(
    (profile) => (profile as { isDefault?: unknown } | null)?.isDefault === true,
  )
  const first = (found ?? profiles[0]) as { id?: unknown; name?: unknown } | undefined
  return typeof first?.id === 'string'
    ? { id: first.id, name: typeof first.name === 'string' ? first.name : '' }
    : undefined
}

function launch(storage: SyncStorage, unsaved?: SyncEntry[]): Sync {
  active = createPageSync(storage)
  active.start(unsaved)
  return active
}

/**
 * Para el sincronizador de la página y, con `storage`, arranca otro: cambiar de personaje
 * (switch.ts) lo para mientras cambia el progreso del navegador y lo vuelve a arrancar después.
 * `unsaved`: lo que no cupo en el navegador y sigue sin enviar, que solo sabía el parado.
 */
export function relaunchSync(storage?: SyncStorage, unsaved?: SyncEntry[]): Sync | undefined {
  active?.stop()
  active = undefined
  return storage ? launch(storage, unsaved) : undefined
}

/**
 * Apunta para las islas los personajes de /api/me y cuál tiene este navegador (PREM-1). Sin
 * personajes quita lo que hubiera: las islas no pintan selector.
 */
function noteCharacters(storage: SyncStorage, me: unknown, activeId: string | undefined): void {
  const list = charactersOf((me as { profiles?: unknown } | null)?.profiles)
  const active = list.find((c) => c.id === activeId) ?? list[0]
  const photo = (me as { avatarUploaded?: unknown } | null)?.avatarUploaded === true
  writeCharacters(
    storage,
    active ? { v: 1, active: active.id, list, ...(photo && { photo }) } : null,
  )
}

/**
 * Lo del planificador que este navegador aún no envió, de cualquier personaje de la cuenta: lo de
 * antes de guardarlo en ella, o lo que se quedó sin red. Va por su cuenta (lib/planner/client/sync.ts):
 * es de un personaje con nombre, así que no espera al diálogo de importar. Los de solo lectura no
 * lo admitirían.
 */
function sendPlanners(storage: SyncStorage, me: unknown): void {
  const list = charactersOf((me as { profiles?: unknown } | null)?.profiles)
  const ids = list.filter((c) => !c.readOnly).map((c) => c.id)
  void pushPlanners(storage, ids, (input, init) => window.fetch(input, init))
}

/** Arranca la sincronización de esta pestaña. Una sola vez por carga de página. */
export async function startProgressSync(
  me: unknown,
  show: (node: ReactNode) => void,
): Promise<Sync | undefined> {
  if (active || starting) {
    // La cuenta cambió (otro personaje creado en /cuenta): la lista de las islas se pone al día.
    const storage = active && localStore()
    if (storage) noteCharacters(storage, me, readState(storage).profile)
    return active
  }
  starting = true
  try {
    const storage = localStore()
    // Sin localStorage no hay progreso en el navegador que sincronizar.
    if (!storage) return undefined
    const profile = defaultProfile(me)
    const bound = readState(storage).profile
    sendPlanners(storage, me)
    // Otro personaje de la misma cuenta ya atado aquí (se eligió en el selector) sigue siéndolo.
    const ids = charactersOf((me as { profiles?: unknown } | null)?.profiles).map((c) => c.id)
    if (!profile || bound === profile.id || (bound && ids.includes(bound))) {
      noteCharacters(storage, me, bound)
      return launch(storage)
    }
    noteCharacters(storage, me, profile.id)
    // La cola que quedó es de otro perfil (su sesión caducó o no pudo salir): nunca se sube a
    // esta cuenta. Lo de ese perfil sigue en el navegador y el diálogo lo ofrece.
    if (bound) clearQueue(storage)

    const findings = await findLocal(storage)
    if (!findings.found) {
      // Nada que ofrecer (a lo sumo marcas de borrado): cuenta como visto, no se sube solo.
      const capturedAt = localCapturedAt(storage)
      writeState(storage, { v: 1, profile: profile.id, ...(capturedAt && { capturedAt }) })
      return launch(storage)
    }
    // UX-01: la cuenta ya contestó la oferta en otro aparato. Lo de este navegador no se sube ni
    // se ofrece: se aparta (guest.ts), el personaje se trae limpio y al salir vuelve lo apartado.
    // Si el navegador no deja apartarlo, se ofrece como la primera vez.
    // Las islas de esta pestaña se enteran al terminar, con el estado ya escrito.
    const stashed = commitProgress(() => {
      if (!importOffered(me) || !stashGuest(storage)) return false
      const capturedAt = localCapturedAt(storage)
      writeState(storage, { v: 1, profile: profile.id, ...(capturedAt && { capturedAt }) })
      return true
    })
    if (stashed) return launch(storage)
    // Algo que ofrecer: hasta elegir no se envía nada y cerrar sesión no borra nada (`pending`).
    writeState(storage, { v: 1, pending: true })
    const { openImport } = await import('@/components/progress-sync/openImport')
    await openImport({
      storage,
      profile,
      characters: charactersOf((me as { profiles?: unknown } | null)?.profiles),
      findings,
      onSync: (sync) => {
        active = sync
      },
      show,
    })
    return undefined
  } finally {
    starting = false
  }
}

/** Solo para las pruebas: olvida el sincronizador de la página. */
export function resetProgressSync(): void {
  active?.stop()
  active = undefined
  starting = false
}
