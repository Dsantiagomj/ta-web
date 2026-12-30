// Lo que la guía de un Dofus hace al cargar (DESIGN.md, Dofus guide page): apuntar su camino, para seguirlo
// dentro de las misiones. El resto, path-island.ts, no se nota hasta que alguien la usa (los paisajes que
// cambian al bajar, la barra, la lista que se abre): baja con el primer gesto.

import { recordWay } from './way-record'

/** `pointerover` llega con el ratón y, al tocar, antes de pulsar. */
const GESTURES = ['pointerover', 'scroll', 'keydown', 'focusin']
/** Los botones que atiende la isla. */
const BUTTONS = '.dbar__needs, .dprep__more'

/** Arranca en una guía ya pintada; devuelve cómo apagarla. */
export function startDofusPath(root: HTMLElement): () => void {
  /** Los srcset de sus paisajes (DofusGuidePage.tsx). */
  const scenes = JSON.parse(root.dataset.scenes!) as string[]
  const page = new AbortController()
  const waiting = new AbortController()
  const { signal } = page
  let pressed: HTMLElement | null | undefined
  let stop: (() => void) | undefined

  const record = () => recordWay(root, scenes)
  record()
  // Al volver a esta página guardada, tras ver otra guía, el camino es otra vez el suyo.
  window.addEventListener('pageshow', (event) => event.persisted && record(), { signal })

  // Lo que se pulsó antes de que llegara la isla responde al llegar.
  root.addEventListener(
    'click',
    ({ target }) => {
      if (!stop) pressed = (target as Element).closest<HTMLElement>(BUTTONS)
    },
    { signal },
  )
  const wake = () => {
    waiting.abort()
    import('./path-island')
      .then(({ startPathIsland }) => {
        if (signal.aborted) return
        stop = startPathIsland(root, scenes)
        pressed?.click()
      })
      .catch((error: unknown) => console.error(error))
  }
  if (scrollY > 0) wake()
  else {
    for (const gesture of GESTURES) {
      window.addEventListener(gesture, wake, { passive: true, signal: waiting.signal })
    }
  }

  return () => {
    waiting.abort()
    page.abort()
    stop?.()
  }
}
