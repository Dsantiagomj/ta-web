import { useState } from 'react'

// Lo escrito a medias, por anuncio o por sitio: cerrar no lo pierde, y tampoco pasar del panel a la
// página del tablero o volver, que son navegaciones completas. Va en `sessionStorage`, de esta pestaña,
// y se borra al enviarlo y al cerrar sesión (src/lib/progress-sync/account-traces.ts).
const KEY = 'ta-web:tablero-borradores'

type Drafts = Record<string, unknown>
/** Sin almacenamiento, dura lo que la página. */
let memory: Drafts = {}

function all(): Drafts {
  try {
    const saved: unknown = JSON.parse(window.sessionStorage.getItem(KEY) ?? '{}')
    return saved && typeof saved === 'object' ? (saved as Drafts) : {}
  } catch {
    return memory
  }
}

function save(drafts: Drafts) {
  memory = drafts
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(drafts))
  } catch {
    // Queda en `memory`.
  }
}

/** Lo guardado encima de lo vacío; un campo que no es de su clase no vale. Los opcionales son texto. */
function restored<T extends object>(saved: unknown, empty: T): T {
  const kinds = empty as Record<string, unknown>
  const good = Object.entries(saved ?? {}).filter(
    ([field, value]) => typeof value === typeof (kinds[field] ?? ''),
  )
  return { ...empty, ...Object.fromEntries(good) }
}

export type Draft<T> = [T, change: (patch: Partial<T>) => void, clear: () => void]

export function useDraft<T extends object>(key: string, empty: T): Draft<T> {
  const [draft, setDraft] = useState(() => restored(all()[key], empty))
  return [
    draft,
    (patch) => {
      const next = { ...draft, ...patch }
      setDraft(next)
      save({ ...all(), [key]: next })
    },
    () => {
      setDraft(empty)
      const rest = { ...all() }
      delete rest[key]
      save(rest)
    },
  ]
}
