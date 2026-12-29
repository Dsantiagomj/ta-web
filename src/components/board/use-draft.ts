import { useState } from 'react'

import { BOARD_DRAFTS_KEY } from '@/lib/browser-storage/board-keys'
import { readText, sessionStore, writeText } from '@/lib/browser-storage/storage'

// Lo escrito a medias, por anuncio o por sitio: cerrar no lo pierde, y tampoco pasar del panel a la
// página del tablero o volver, que son navegaciones completas. Va en `sessionStorage`, de esta pestaña,
// y se borra al enviarlo y al cerrar sesión (src/lib/progress-sync/account-traces.ts).

type Drafts = Record<string, unknown>
/** Sin almacenamiento, dura lo que la página. */
let memory: Drafts = {}

function all(): Drafts {
  const text = readText(sessionStore(), BOARD_DRAFTS_KEY)
  if (text === undefined) return memory
  try {
    const saved: unknown = JSON.parse(text ?? '{}')
    return saved && typeof saved === 'object' ? (saved as Drafts) : {}
  } catch {
    return memory
  }
}

function save(drafts: Drafts) {
  memory = drafts
  // Si no se puede, queda en `memory`.
  writeText(sessionStore(), BOARD_DRAFTS_KEY, JSON.stringify(drafts))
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
