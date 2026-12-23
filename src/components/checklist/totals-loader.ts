// Objetos: la página lleva su hueco (TotalsPlaceholder) y el contenido llega del servidor al abrir
// su pestaña (GET /api/objetos/<slug>), una vez.
import { copyButtons } from '@/components/game/copy-buttons'

import { fetchFragment, StaleFragment } from './fragment'
import { checklistIslandStrings as s } from './island-strings'

export interface TotalsLoader {
  /** Lo pide si todavía no está ni viene de camino. */
  load(): void
  /** «Reintentar»: lo pide o, si la página quedó vieja, la recarga en esta pestaña. */
  retry(): void
  destroy(): void
}

export function createTotalsLoader({
  hold,
  url,
  order,
  onArrive,
}: {
  /** El hueco, o null si la checklist no pide objetos. */
  hold: HTMLElement | null
  url: string
  /** El orden de los pasos de la página (stepOrder). */
  order: string
  /** Acaba de entrar en la página. */
  onArrive(totals: HTMLElement): void
}): TotalsLoader {
  let request: AbortController | null = null
  let totals: HTMLElement | null = null
  let stopped = false
  let stale = false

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
    if (arrived.dataset.ckOrder !== order) throw new StaleFragment('Objetos es de otra versión')
    if (stopped) return
    totals = arrived
    copyButtons(arrived)
    hold?.replaceWith(arrived)
    onArrive(arrived)
  }

  const loader: TotalsLoader = {
    load() {
      if (!hold || totals || request || stale) return
      request = new AbortController()
      say(false)
      bring(request)
        .catch((error: unknown) => {
          if (stopped) return
          console.error(error)
          stale = error instanceof StaleFragment
          say(true)
        })
        .finally(() => {
          request = null
        })
    },
    retry() {
      if (!stale) return loader.load()
      history.replaceState(null, '', '#ck-p-obj')
      location.reload()
    },
    destroy() {
      stopped = true
      request?.abort()
      if (hold) totals?.replaceWith(hold)
    },
  }
  return loader
}
