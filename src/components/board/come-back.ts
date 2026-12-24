// La vuelta desde una página en grande (return-way.ts) al paso, a la guía o a la lista del Ocre. El
// navegador salta a `#paso-N` cuando quiere, la checklist trae el paso aparte y el botón espera a la
// cuenta: la altura se pone después de todo eso. Quien ya se movió manda, y no se toca nada.
import { cameFrom, pathOf } from './return-way'

/** Desde aquí el panel convive con la página (SidePanel.tsx); con menos la taparía. */
export const SIDE = '(min-width: 64rem)'
/** Con la red muy lenta, más tarde ya no se espera volver. */
const PATIENCE = 20_000
const MOVES = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const

/**
 * Al llegar a otra página: el camino, si es una vuelta desde la página en grande, por su enlace o por
 * las flechas del navegador. Solo vale una vez.
 */
export function takeWay<Way extends { href: string }>(
  { page, saved, forget }: { page: string; saved: () => Way | null; forget: () => void },
  restored = false,
): Way | null {
  const way = saved()
  if (!way) {
    forget()
    return null
  }
  if (pathOf(way.href) !== window.location.pathname) return null
  forget()
  const [entry] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
  const back = restored || cameFrom() === page || entry?.type === 'back_forward'
  return back ? way : null
}

/** El botón de un sitio del tablero, cuando el paso ya está a la vista. */
export function buttonAt(place: string): HTMLButtonElement | null {
  const at = place.indexOf(':')
  const ref = CSS.escape(place.slice(at + 1))
  return document.querySelector(
    place.slice(0, at) === 'step'
      ? `.ck-step[data-open] [data-board-step="${ref}"] button`
      : `[data-board-guide="${ref}"] button`,
  )
}

const frame = () => new Promise((done) => requestAnimationFrame(done))

/**
 * Deja la página como estaba; `find` da el botón cuando la página ya está lista, y `open` abre el
 * panel. Devuelve cómo dejar de intentarlo.
 */
export function comeBack(
  way: { y: number; inner?: number },
  find: () => HTMLButtonElement | null,
  open: () => Promise<void>,
): () => void {
  const stop = new AbortController()
  const { signal } = stop
  const give = () => stop.abort()
  for (const move of MOVES) {
    window.addEventListener(move, give, { signal, capture: true, passive: true })
  }
  const restore = async () => {
    if (document.readyState !== 'complete') {
      await new Promise((done) => window.addEventListener('load', done, { once: true, signal }))
    }
    const until = performance.now() + PATIENCE
    let button = find()
    while (!button) {
      if (signal.aborted || performance.now() > until) return
      await frame()
      button = find()
    }
    if (signal.aborted) return
    if (window.matchMedia(SIDE).matches) await open()
    else button.focus({ preventScroll: true })
    // Un cuadro para lo que se acaba de pintar y otro para su sitio definitivo.
    await frame()
    await frame()
    if (signal.aborted) return
    window.scrollTo({ top: way.y, behavior: 'instant' })
    const step = button.closest('.ck-step__scroll')
    if (step && way.inner !== undefined) step.scrollTop = way.inner
  }
  void restore().finally(give)
  return give
}
