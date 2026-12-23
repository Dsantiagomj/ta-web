import { useState } from 'react'

/** Lo escrito a medias, por anuncio o por sitio, mientras dure la página: cerrar no lo pierde. */
const drafts = new Map<string, unknown>()

export type Draft<T> = [T, change: (patch: Partial<T>) => void, clear: () => void]

export function useDraft<T extends object>(key: string, empty: T): Draft<T> {
  const [draft, setDraft] = useState(() => (drafts.get(key) as T | undefined) ?? empty)
  const keep = (next: T) => {
    drafts.set(key, next)
    setDraft(next)
  }
  return [
    draft,
    (patch) => keep({ ...draft, ...patch }),
    () => {
      setDraft(empty)
      drafts.delete(key)
    },
  ]
}
