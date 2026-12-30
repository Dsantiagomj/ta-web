// «Ocultar lo hecho» (Premium; docs/agents/design/achievements-dofus.md, Hide what is done): el
// interruptor y cómo se van y vuelven las filas. Lo usan /metalogros (metalogros-hide.ts) y la página de
// un logro (page/achievement-progress.ts), y es la misma elección en los dos, guardada en este navegador.

import { smoothUpdate } from '@/components/ui/view-transition'
import { HIDE_DONE_KEY } from '@/lib/browser-storage/metalogros-keys'
import { localStore, readText, removeKey, writeText } from '@/lib/browser-storage/storage'

import './hide-done.css'

export interface HideDone {
  node: HTMLButtonElement
  readonly on: boolean
  /**
   * Deja sin ver (`data-gone`) solo lo de `next`; lo demás vuelve. `also` va en el mismo cambio. La
   * primera vez, y con `now`, sin transición.
   */
  apply(next: Set<HTMLElement>, also?: () => void, now?: boolean): void
}

export function hideDone(label: string, changed: () => void): HideDone {
  const storage = localStore()
  let on = readText(storage, HIDE_DONE_KEY) !== null
  let wanted = new Set<HTMLElement>()
  let shown = wanted
  let first = true

  const node = document.createElement('button')
  node.type = 'button'
  node.className = 'hd'
  node.setAttribute('role', 'switch')
  node.setAttribute('aria-checked', String(on))
  node.textContent = label
  node.addEventListener('click', () => {
    on = !on
    node.setAttribute('aria-checked', String(on))
    if (on) writeText(storage, HIDE_DONE_KEY, '1')
    else removeKey(storage, HIDE_DONE_KEY)
    changed()
  })

  return {
    node,
    get on() {
      return on
    },
    apply(next, also, now = first) {
      first = false
      const same = next.size === wanted.size && [...next].every((it) => wanted.has(it))
      wanted = next
      const update = () => {
        for (const it of shown) if (!wanted.has(it)) it.removeAttribute('data-gone')
        for (const it of wanted) it.setAttribute('data-gone', '')
        shown = wanted
        also?.()
        // Marcar una la quita: el foco no se pierde con ella.
        if (document.activeElement?.closest('[data-gone]')) node.focus({ preventScroll: true })
      }
      if (same || now) update()
      else smoothUpdate(update, 'oculta')
    },
  }
}
