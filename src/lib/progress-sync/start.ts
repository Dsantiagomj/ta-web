// El arranque de la sincronización (PROG-5, PROG-6). `AccountButton` lo carga con `import()` cuando
// /api/me dice que hay sesión y le pasa esa respuesta; con las cuentas apagadas o sin sesión, este
// módulo no se pide nunca (el presupuesto de las páginas es de 150 KB y las guías van justas).
//
// La primera vez que un perfil entra en este navegador (`ta-web:progress-sync` no lo tiene), si
// hay progreso o claves antiguas, no se envía ni se trae nada: se abre el diálogo de importar y
// la sincronización arranca cuando el miembro elige (S7: nada se escribe antes de confirmar).
import { findLocal } from './import'
import { readState, writeState, type SyncStorage } from './queue'
import { createPageSync, type Sync } from './sync'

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
export async function startProgressSync(me: unknown): Promise<Sync | undefined> {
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
    if (!profile || readState(storage).profile === profile.id) return launch(storage)

    const findings = await findLocal(storage)
    if (!findings.found) {
      writeState(storage, { v: 1, profile: profile.id })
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
