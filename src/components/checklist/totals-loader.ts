// Objetos: la página lleva su hueco (TotalsPlaceholder) y el contenido llega del servidor al abrir
// su pestaña (GET /api/objetos/<slug>), una vez.
import { copyButtons } from '@/components/game/copy-buttons'

import { fetchFragment } from './fragment'
import { checklistIslandStrings as s } from './island-strings'

export interface TotalsLoader {
  /** Lo pide si todavía no está ni viene de camino. */
  load(): void
  destroy(): void
}

export function createTotalsLoader({
  hold,
  url,
  onArrive,
}: {
  /** El hueco, o null si la checklist no pide objetos. */
  hold: HTMLElement | null
  url: string
  /** Acaba de entrar en la página. */
  onArrive(totals: HTMLElement): void
}): TotalsLoader {
  let request: AbortController | null = null
  let totals: HTMLElement | null = null
  let stopped = false

  const say = (failed: boolean) => {
    hold?.toggleAttribute('data-error', failed)
    const status = hold?.querySelector('[data-ck-totals-status]')
    const alert = hold?.querySelector('[data-ck-totals-alert]')
    if (status) status.textContent = failed ? '' : s.totalsLoading
    if (alert) alert.textContent = failed ? s.totalsFailed : ''
  }

  async function bring(controller: AbortController) {
    const content = await fetchFragment(url, controller)
    const arrived = content.firstElementChild as HTMLElement | null
    if (!arrived) throw new Error('Objetos llegó vacío')
    if (stopped) return
    totals = arrived
    copyButtons(arrived)
    hold?.replaceWith(arrived)
    onArrive(arrived)
  }

  return {
    load() {
      if (!hold || totals || request) return
      request = new AbortController()
      say(false)
      bring(request)
        .catch((error: unknown) => {
          if (stopped) return
          console.error(error)
          say(true)
        })
        .finally(() => {
          request = null
        })
    },
    destroy() {
      stopped = true
      request?.abort()
      if (hold) totals?.replaceWith(hold)
    },
  }
}
