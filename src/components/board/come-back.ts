// La vuelta al paso o a la guía desde el tablero (way-back.ts). El navegador salta a `#paso-N` cuando
// quiere, la checklist trae el paso aparte y el botón espera a la cuenta: la altura se pone después
// de todo eso. Quien ya se movió manda, y no se toca nada.
import type { WayBack } from './way-back'

/** Desde aquí el panel convive con la página (BoardPanel.tsx); con menos taparía el paso. */
const SIDE = '(min-width: 64rem)'
/** Con la red muy lenta, más tarde ya no se espera volver. */
const PATIENCE = 20_000
const MOVES = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const

/** El botón del sitio, cuando el paso ya está a la vista. */
function buttonAt(place: string): HTMLButtonElement | null {
  const at = place.indexOf(':')
  const ref = CSS.escape(place.slice(at + 1))
  return document.querySelector(
    place.slice(0, at) === 'step'
      ? `.ck-step[data-open] [data-board-step="${ref}"] button`
      : `[data-board-guide="${ref}"] button`,
  )
}

const frame = () => new Promise((done) => requestAnimationFrame(done))

/** Deja la página como estaba; `open` abre el panel. Devuelve cómo dejar de intentarlo. */
export function comeBack(way: WayBack, open: () => Promise<void>): () => void {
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
    let button = buttonAt(way.place)
    while (!button) {
      if (signal.aborted || performance.now() > until) return
      await frame()
      button = buttonAt(way.place)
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
    if (step) step.scrollTop = way.inner
  }
  void restore().finally(give)
  return give
}
