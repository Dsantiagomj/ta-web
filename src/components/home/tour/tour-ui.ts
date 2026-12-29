// La guía por dentro: qué parte está encendida. En el computador se queda clavada y la decide la
// bajada; el ratón, el foco o un clic mandan sobre ella. En el celular, la que se está leyendo.
import { isStill } from '../tabs-ui'

/** Donde la guía se queda clavada (tour.css). */
const PINNED =
  '(min-width: 64rem) and (min-height: 38rem) and (prefers-reduced-motion: no-preference)'
/** La bajada: un poco de entrada y luego un tramo por parte. */
const LEAD = 0.08
const SPAN = 0.21
/** Lo que se corre la guía en cada parte cuando no cabe entera, de lo que sobra. */
const PAN = [0.5, 0.5, 0, -0.25, -0.5]
/** Lo que ocupan la cabecera y el aire de arriba y abajo, en rem. */
const AROUND = 8.5

const partOf = (target: EventTarget | null) => {
  const part = (target as Element | null)?.closest<HTMLElement>('[data-tour-step], [data-part]')
  return Number(part?.dataset.tourStep ?? part?.dataset.part ?? 0)
}

export function start(section: HTMLElement): () => void {
  const stop = new AbortController()
  const { signal } = stop
  const page = section.querySelector<HTMLElement>('.spec__page')!
  const parts = [...section.querySelectorAll<HTMLElement>('[data-part]')]
  const marked = [
    ...section.querySelectorAll<HTMLElement>('[data-part], [data-tour-step], [data-note]'),
  ].map((el) => {
    const { part, tourStep, note } = el.dataset
    return [el, Number(part ?? tourStep ?? note)] as const
  })
  const pinned = matchMedia(PINNED)
  const wide = matchMedia('(min-width: 64rem)')
  const isPinned = () => pinned.matches && CSS.supports('animation-timeline: view()')

  let shown = -1
  let pointed = 0
  let picked = 1
  let spare = 0

  const pan = () => {
    if (isPinned()) page.style.setProperty('--pan', `${Math.round(spare * PAN[shown]!)}px`)
  }
  const reading = () => {
    const seen = parts.filter((part) => {
      const { top, bottom } = part.getBoundingClientRect()
      return top < innerHeight * 0.6 && bottom > 0
    })
    return Number(seen.at(-1)?.dataset.part ?? 0)
  }
  const scrolled = () => {
    const { top, height } = section.getBoundingClientRect()
    const at = -top / (height - innerHeight)
    return at < LEAD ? 0 : Math.min(4, 1 + Math.floor((at - LEAD) / SPAN))
  }
  const update = () => {
    const now = pointed || (isPinned() ? scrolled() : wide.matches ? picked : reading())
    if (now === shown) return
    shown = now
    for (const [el, part] of marked) el.toggleAttribute('data-on', part === now)
    pan()
  }
  /** Entera si cabe; en ventanas bajas se queda legible y se corre de una parte a otra. */
  const fit = () => {
    if (isPinned()) {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
      const free = innerHeight - AROUND * rem
      const scale = Math.max(0.84, Math.min(1, free / page.offsetHeight))
      spare = Math.max(0, page.offsetHeight * scale - free)
      page.style.setProperty('--fit', scale.toFixed(3))
    } else {
      page.style.removeProperty('--fit')
      page.style.removeProperty('--pan')
    }
    update()
    pan()
  }
  const point = (part: number) => {
    pointed = part
    if (part) picked = part
    update()
  }

  section.addEventListener(
    'pointerover',
    (event) => event.pointerType === 'mouse' && point(partOf(event.target)),
    { signal },
  )
  section.addEventListener('pointerleave', () => point(0), { signal })
  section.addEventListener(
    'focusin',
    ({ target }) => (target as Element).matches(':focus-visible') && point(partOf(target)),
    { signal },
  )
  section.addEventListener('focusout', () => point(0), { signal })
  section.addEventListener(
    'click',
    ({ target }) => {
      if (!(target as Element).closest('[data-tour-step]')) return
      picked = partOf(target)
      if (isPinned()) {
        const { top, height } = section.getBoundingClientRect()
        const at = LEAD + (picked - 0.5) * SPAN
        scrollTo({
          top: scrollY + top + at * (height - innerHeight),
          behavior: isStill() ? 'auto' : 'smooth',
        })
      }
      update()
    },
    { signal },
  )

  let frame = 0
  addEventListener(
    'scroll',
    () => {
      frame ||= requestAnimationFrame(() => {
        frame = 0
        update()
      })
    },
    { signal, passive: true },
  )
  addEventListener('resize', fit, { signal })
  const grown = new ResizeObserver(fit)
  grown.observe(page)

  return () => {
    stop.abort()
    grown.disconnect()
    cancelAnimationFrame(frame)
  }
}
