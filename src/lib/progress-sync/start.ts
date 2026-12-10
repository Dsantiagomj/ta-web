// El arranque de la sincronización (PROG-5). `AccountButton` lo carga con `import()` cuando
// /api/me dice que hay sesión y le pasa esa respuesta; con las cuentas apagadas o sin sesión, este
// módulo no se pide nunca (el presupuesto de las páginas es de 150 KB y las guías van justas).
import { readState, writeState } from './queue'
import { createSync, type Sync } from './sync'

let active: Sync | undefined

/** El sincronizador en marcha en esta pestaña, si lo hay. */
export const activeSync = () => active

/** El perfil por defecto de la respuesta de /api/me: el primero, que es el que sirve el servidor. */
export function defaultProfile(me: unknown): string | undefined {
  const profiles = (me as { profiles?: unknown } | null)?.profiles
  if (!Array.isArray(profiles)) return undefined
  const found = profiles.find(
    (profile) => (profile as { isDefault?: unknown } | null)?.isDefault === true,
  ) as { id?: unknown } | undefined
  const first = (found ?? profiles[0]) as { id?: unknown } | undefined
  return typeof first?.id === 'string' ? first.id : undefined
}

/** Arranca la sincronización de esta pestaña. Una sola vez por carga de página. */
export function startProgressSync(me: unknown): Sync | undefined {
  if (active) return active
  let storage: Storage
  try {
    storage = window.localStorage
  } catch {
    // Sin localStorage no hay progreso en el navegador que sincronizar.
    return undefined
  }
  const profile = defaultProfile(me)
  if (profile && readState(storage).profile !== profile) writeState(storage, { v: 1, profile })
  active = createSync({
    storage,
    // Las islas guardan por su envoltorio (`safeStorage`), pero acaba en este mismo localStorage.
    ownsWrite: () => true,
    fetch: (input, init) => window.fetch(input, init),
  })
  active.start()
  return active
}

/** Solo para las pruebas: olvida el sincronizador de la página. */
export function resetProgressSync(): void {
  active?.stop()
  active = undefined
}
