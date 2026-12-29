// «Herramientas para jugar»: las pestañas, el recorrido automático y la escena de cada una.
// Todo corre solo mientras el escenario se ve; con «Pausar» o al tocar algo, se queda en la
// herramienta elegida, que se anima una vez en menos de cinco segundos (WCAG 2.2.2).
import { breathe, startDepth, wake } from '../scene-ui'
import { isStill, startTabs } from '../tabs-ui'
import { guessScript } from './guess-ui'
import { overlayScript } from './overlay-ui'

/** Lo que hace una escena además de su CSS. `rest` la deja como se ve sin movimiento. */
export interface Script {
  play(later: (ms: number, run: () => void) => void): void
  rest(): void
}

export function start(section: HTMLElement): () => void {
  const stop = new AbortController()
  const { signal } = stop
  const list = section.querySelector<HTMLElement>('.tools__tabs')!
  const stage = section.querySelector<HTMLElement>('.tools__stage')!
  const pause = section.querySelector<HTMLElement>('.tools__pause')!
  const pill = section.querySelector<HTMLElement>('.tools__pill')!
  const bar = pill.querySelector<HTMLElement>('i')!
  const behind = [
    ...section.querySelectorAll<HTMLImageElement>('.tools__land img, .tools__cast img'),
  ]
  const keyOf = (tab: HTMLElement) => tab.id.replace('tl-', '')
  const sceneOf = (key: string) => section.querySelector<HTMLElement>(`[data-scene="${key}"]`)!

  let timers: ReturnType<typeof setTimeout>[] = []
  let calm = () => {}
  let calmLater: ReturnType<typeof setTimeout> | undefined
  /** El escenario se ve y la pestaña del navegador también. */
  let running = false

  const quiet = () => {
    timers.forEach(clearTimeout)
    timers = []
  }
  const relax = () => {
    clearTimeout(calmLater)
    calm()
  }
  const later = (ms: number, run: () => void) => {
    if (running) timers.push(setTimeout(run, ms))
  }

  const touring = () => section.dataset.tour === 'on'
  const tour = (on: boolean) => {
    section.dataset.tour = on ? 'on' : 'off'
    pause.querySelector('span')!.textContent = (on ? pause.dataset.pause : pause.dataset.resume)!
    if (!on) relax()
  }

  const scripts: Partial<Record<string, Script>> = {}
  if (sceneOf('games')) scripts.games = guessScript(sceneOf('games'))
  if (sceneOf('overlay')) scripts.overlay = overlayScript(sceneOf('overlay'), signal, quiet)

  const play = (key: string) => {
    quiet()
    relax()
    const scene = sceneOf(key)
    scene.removeAttribute('data-play')
    if (isStill()) return scripts[key]?.rest()
    // Vuelve a empezar las animaciones de su CSS.
    void scene.offsetWidth
    scene.dataset.play = ''
    scripts[key]?.play(later)
    if (!running) return
    calm = breathe(scene)
    if (!touring()) calmLater = setTimeout(relax, 4800)
  }

  const place = () => {
    const tab = tabs.current
    pill.style.width = `${tab.offsetWidth}px`
    pill.style.height = `${tab.offsetHeight}px`
    pill.style.transform = `translate(${tab.offsetLeft}px, ${tab.offsetTop}px)`
  }

  /** El sitio de detrás: enciende el de esa pestaña y pide ya el de la siguiente. */
  const travel = (tab: HTMLElement) => {
    const next = tabs.tabs[(tabs.tabs.indexOf(tab) + 1) % tabs.tabs.length]
    for (const img of behind) {
      const on = img.dataset.of === keyOf(tab)
      if (on || img.dataset.of === keyOf(next)) wake(img)
      img.toggleAttribute('data-on', on)
    }
    bar.style.animation = 'none'
    void bar.offsetWidth
    bar.style.animation = ''
  }

  const tabs = startTabs(list, signal, (tab, byHand) => {
    if (byHand) tour(false)
    place()
    travel(tab)
    play(keyOf(tab))
  })

  /** Una carta del hero o del pie abre la suya: `#t-games` es la pestaña `tl-games`. */
  const ask = (hash: string) => {
    const tab = tabs.tabs.find((each) => `#t-${keyOf(each)}` === hash)
    if (!tab) return
    tour(false)
    tabs.pick(tab)
  }
  document.addEventListener(
    'click',
    (event) =>
      ask((event.target as Element).closest<HTMLAnchorElement>('a[href*="#t-"]')?.hash ?? ''),
    { signal },
  )

  bar.addEventListener(
    'animationend',
    () => {
      if (!touring()) return
      const { tabs: all, current } = tabs
      tabs.pick(all[(all.indexOf(current) + 1) % all.length])
    },
    { signal },
  )
  pause.addEventListener('click', () => tour(!touring()), { signal })
  stage.addEventListener('pointerdown', () => tour(false), { signal })
  stage.addEventListener(
    'focusin',
    (event) => {
      if ((event.target as Element).matches(':focus-visible')) tour(false)
    },
    { signal },
  )
  stage.addEventListener(
    'click',
    (event) => {
      if ((event.target as Element).closest('.tools__again')) play(keyOf(tabs.current))
    },
    { signal },
  )

  // Empieza con el escenario a la vista y para al perderlo; al volver, la escena empieza de nuevo.
  let visible = false
  const look = () => {
    const now = visible && document.visibilityState === 'visible'
    if (now === running) return
    running = now
    section.toggleAttribute('data-away', !now)
    if (now) {
      travel(tabs.current)
      play(keyOf(tabs.current))
    } else {
      relax()
      quiet()
    }
  }
  section.dataset.away = ''
  document.addEventListener('visibilitychange', look, { signal })
  const seen = new IntersectionObserver(
    ([{ intersectionRect, boundingClientRect }]) => {
      const share = intersectionRect.height / Math.min(boundingClientRect.height, innerHeight)
      if (share >= 0.6) visible = true
      else if (share < 0.35) visible = false
      look()
      if (!share && !running) play(keyOf(tabs.current))
    },
    { threshold: Array.from({ length: 21 }, (_, i) => i / 20) },
  )
  seen.observe(stage)

  const wide = matchMedia('(min-width: 64rem)')
  const orient = () =>
    list.setAttribute('aria-orientation', wide.matches ? 'vertical' : 'horizontal')
  wide.addEventListener('change', orient, { signal })
  orient()
  // La fuente de los botones puede llegar después: la ficha sigue a su botón.
  const resized = new ResizeObserver(place)
  for (const tab of tabs.tabs) resized.observe(tab)
  if (isStill()) tour(false)
  // La que se pidió antes de que esto llegara, o la de un enlace guardado.
  ask(location.hash)
  startDepth(section, signal)

  return () => {
    stop.abort()
    seen.disconnect()
    resized.disconnect()
    relax()
    quiet()
  }
}
