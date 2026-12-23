// Los pasos de una checklist que la página no lleva: cada uno llega como HTML del servidor la
// primera vez que hace falta (GET /api/pasos/<slug>/<stepId>) y se queda en su sitio del panel.
import { copyButtons } from '@/components/game/copy-buttons'
import { checklistStepUrl, STEP_REQUEST } from '@/lib/checklists/step-url'

/** Lo que se espera a un paso antes de darlo por fallido. */
const TIMEOUT_MS = 15_000

export interface StepLoader {
  /** El paso N si ya está en la página. */
  get(n: number): HTMLElement | null
  /** El paso N, pedido una sola vez; si falla, la siguiente llamada lo vuelve a pedir. */
  load(n: number): Promise<HTMLElement>
  destroy(): void
}

interface Options {
  slug: string
  /** El sello del contenido con el que se pintó la página (src/lib/checklists/stamp.ts). */
  stamp: string
  preview: boolean
  /** Los ID de los pasos, en su orden. */
  stepIds: string[]
  pane: HTMLElement
  /** Un paso acaba de entrar en la página. */
  onArrive(step: HTMLElement): void
}

export function createStepLoader(options: Options): StepLoader {
  const { slug, stamp, preview, stepIds, pane, onArrive } = options
  const pending = new Map<number, Promise<HTMLElement>>()
  const requests = new Set<AbortController>()
  const arrived: HTMLElement[] = []
  let stopped = false

  const row = (n: number) => document.querySelector<HTMLElement>(`.ck-row[data-n="${n}"]`)
  // Puede estar en el panel o en la hoja del móvil.
  const get = (n: number) =>
    document.querySelector<HTMLElement>(`article.ck-step[data-step="${n}"]`)

  async function request(n: number): Promise<HTMLElement> {
    const stepId = stepIds[n - 1]
    if (!stepId) throw new Error(`No hay paso ${n}`)
    const controller = new AbortController()
    requests.add(controller)
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
    try {
      const response = await fetch(checklistStepUrl({ slug, stepId, stamp, preview }), {
        signal: controller.signal,
      })
      if (!response.ok) throw new Error(`El paso ${n} respondió ${response.status}`)
      const template = document.createElement('template')
      template.innerHTML = await response.text()
      const step = template.content.querySelector<HTMLElement>('article.ck-step')
      // Con otro número, la lista de la página ya no es la publicada: sería otro paso.
      if (Number(step?.dataset.step) !== n) throw new Error(`El paso ${n} es de otra versión`)
      if (stopped) throw new Error('La isla ya se paró')
      return place(step!, n)
    } finally {
      clearTimeout(timer)
      requests.delete(controller)
    }
  }

  function place(step: HTMLElement, n: number) {
    copyButtons(step)
    // El id #paso-N lo guardaba su fila mientras el paso no estaba.
    row(n)?.removeAttribute('id')
    pane.insertBefore(step, stepAfter(pane, n))
    arrived.push(step)
    onArrive(step)
    return step
  }

  function load(n: number): Promise<HTMLElement> {
    const here = get(n)
    if (here) return Promise.resolve(here)
    const already = pending.get(n)
    if (already) return already
    const line = row(n)
    if (line) line.dataset.ckLoad = 'loading'
    const asked = request(n)
      .then((step) => {
        if (line) delete line.dataset.ckLoad
        return step
      })
      .catch((error: unknown) => {
        if (line) line.dataset.ckLoad = 'error'
        throw error
      })
      .finally(() => pending.delete(n))
    pending.set(n, asked)
    return asked
  }

  const onRequest = (event: Event) => {
    const n = Number((event as CustomEvent<number>).detail)
    load(n).catch((error: unknown) => {
      if (!stopped) console.error(error)
    })
  }
  document.addEventListener(STEP_REQUEST, onRequest)

  return {
    get,
    load,
    destroy() {
      stopped = true
      document.removeEventListener(STEP_REQUEST, onRequest)
      for (const controller of requests) controller.abort()
      for (const step of arrived) {
        const n = Number(step.dataset.step)
        step.remove()
        if (row(n)) row(n)!.id = `paso-${n}`
      }
      for (const line of document.querySelectorAll<HTMLElement>('.ck-row[data-ck-load]')) {
        delete line.dataset.ckLoad
      }
    },
  }
}

/** Delante de qué va el paso N en el panel: el siguiente que haya, o el esqueleto del final. */
export function stepAfter(pane: HTMLElement, n: number): Element | null {
  return (
    [...pane.children].find(
      (el) => !el.matches('.ck-step') || Number((el as HTMLElement).dataset.step) > n,
    ) ?? null
  )
}
