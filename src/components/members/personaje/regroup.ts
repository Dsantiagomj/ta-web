import { useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'

import { smoothUpdate } from '@/components/ui/view-transition'
import { localStore } from '@/lib/browser-storage/storage'
import {
  activeCharacter,
  CHARACTER_KEY,
  readCharacters,
  type Character,
} from '@/lib/checklists/progress/character'

/**
 * Cambia la lista de /cuenta/personaje cuando algo va a otro sitio, dentro de una transición de
 * vista de tipo «personajes» (personajes.css): las tarjetas se deslizan a su grupo. `then` va
 * después, con todo en su sitio: un aviso `role="status"` que se mueve con su texto ya puesto no
 * se anuncia.
 */
export function regroup(update: () => void, then?: () => void) {
  smoothUpdate(() => {
    flushSync(update)
    // Mover un nodo reinicia sus animaciones de entrada, y el formulario que se cierra aún se
    // estaría yendo: sin ellas, la transición lleva cada tarjeta ya quieta.
    const moving = document.querySelector('.mb-chars')?.getAnimations?.({ subtree: true })
    moving?.forEach((animation) => animation.cancel())
    then?.()
  }, 'personajes')
}

/** El personaje activo de este navegador, que apunta el menú de la cuenta. */
function stored(): Character | undefined {
  const storage = localStore()
  // Con el almacenamiento bloqueado no hay activo: manda el principal.
  return storage ? activeCharacter(readCharacters(storage)) : undefined
}

function subscribe(change: () => void) {
  let last = stored()
  const listen = (event: StorageEvent) => {
    if (event.key !== null && event.key !== CHARACTER_KEY) return
    const next = stored()
    const moves = last && next && last.id !== next.id && last.server !== next.server
    last = next
    if (moves) regroup(change)
    else change()
  }
  window.addEventListener('storage', listen)
  return () => window.removeEventListener('storage', listen)
}

/** El id del personaje activo, o `null` si este navegador aún no lo sabe (y en el servidor). */
export const useActiveId = (): string | null =>
  useSyncExternalStore(
    subscribe,
    () => stored()?.id ?? null,
    () => null,
  )
