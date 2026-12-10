// El arranque de la sincronización (PROG-5, PROG-6). `AccountButton` lo carga con `import()` cuando
// /api/me dice que hay sesión y le pasa esa respuesta; con las cuentas apagadas o sin sesión, este
// módulo no se pide nunca (el presupuesto de las páginas es de 150 KB y las guías van justas).
//
// La primera vez que un perfil entra en este navegador (`ta-web:progress-sync` no lo tiene), si
// hay progreso o claves antiguas, no se envía ni se trae nada: se abre el diálogo de importar y
// la sincronización arranca cuando el miembro elige (S7: nada se escribe antes de confirmar).
// `show` pinta el diálogo en el árbol de React de quien llama (`AccountButton`).
import type { ReactNode } from 'react'

import { findLocal } from './import'
import { clearQueue, readState, writeState, type SyncStorage } from './queue'
import { createPageSync, localCapturedAt, type Sync } from './sync'

let active: Sync | undefined
let starting = false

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

function launch(storage: SyncStorage): Sync {
  active = createPageSync(storage)
  active.start()
  return active
}

/** Arranca la sincronización de esta pestaña. Una sola vez por carga de página. */
export async function startProgressSync(
  me: unknown,
  show: (node: ReactNode) => void,
): Promise<Sync | undefined> {
  if (active || starting) return active
  starting = true
  try {
    let storage: Storage
    try {
      storage = window.localStorage
    } catch {
      // Sin localStorage no hay progreso en el navegador que sincronizar.
      return undefined
    }
    const profile = defaultProfile(me)
    const bound = readState(storage).profile
    if (!profile || bound === profile.id) return launch(storage)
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
    // Algo que ofrecer: hasta elegir no se envía nada y cerrar sesión no borra nada (`pending`).
    writeState(storage, { v: 1, pending: true })
    const { openImport } = await import('@/components/progress-sync/openImport')
    await openImport({
      storage,
      profile,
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
