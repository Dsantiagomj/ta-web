import { useMemo, useSyncExternalStore } from 'react'

import { localStore } from '@/lib/browser-storage/storage'
import { onCharacterChange, readCharacters } from '@/lib/checklists/progress/character'
import { readRecent } from '@/lib/checklists/progress/character-list'

// Una línea por id: el equipo que apunta la guía (`*Tal Kasha`) lleva espacios.
/** El activo y los últimos usados, en un texto: así el valor solo cambia cuando cambian. */
function stored(): string {
  const storage = localStore()
  const active = storage && readCharacters(storage)?.active
  return active ? [active, ...readRecent(storage)].join('\n') : ''
}

/**
 * Con quién se juega en este navegador y los últimos usados, el más reciente primero. En el servidor,
 * y mientras el navegador no lo sabe, nadie: quien pinta cuenta con el principal.
 */
export function useLastUsed(): { activeId: string | null; recent: string[] } {
  const text = useSyncExternalStore(onCharacterChange, stored, () => '')
  return useMemo(() => {
    const [activeId, ...recent] = text ? text.split('\n') : []
    return { activeId: activeId ?? null, recent }
  }, [text])
}
