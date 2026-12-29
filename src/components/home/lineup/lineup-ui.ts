// El reparto de las checklists: elegir un personaje cambia su sitio y su hoja. En el móvil la fila
// se desliza y manda el personaje que queda en el centro.
import { center, startTabs } from '../tabs-ui'

export function start(section: HTMLElement): () => void {
  const stop = new AbortController()
  const { signal } = stop
  const cast = section.querySelector<HTMLElement>('.lineup__cast')!
  const places = [...section.querySelectorAll('.lineup__place')]
  const { tabs, pick, current } = startTabs(cast, signal, (tab) => {
    delete section.dataset.waiting
    places.forEach((place, i) => place.classList.toggle('is-on', tabs[i] === tab))
  })

  // La hoja se dibuja cuando se ve, no antes.
  section.dataset.waiting = ''
  const seen = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return
      delete section.dataset.waiting
      seen.disconnect()
    },
    { rootMargin: '0px 0px -45% 0px' },
  )
  seen.observe(cast)

  let settle: ReturnType<typeof setTimeout> | undefined
  cast.addEventListener(
    'scroll',
    () => {
      clearTimeout(settle)
      settle = setTimeout(() => {
        const middle = cast.scrollLeft + cast.clientWidth / 2
        const away = (tab: HTMLElement) => Math.abs(tab.offsetLeft + tab.offsetWidth / 2 - middle)
        const nearest = tabs.reduce((a, b) => (away(b) < away(a) ? b : a))
        if (nearest.getAttribute('aria-selected') !== 'true') pick(nearest)
      }, 90)
    },
    { signal, passive: true },
  )
  center(current)

  return () => {
    stop.abort()
    seen.disconnect()
    clearTimeout(settle)
  }
}
