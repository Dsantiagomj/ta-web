// Qué zona de /metalogros está abierta (docs/agents/design/achievements-dofus.md, Metalogros index):
// la URL manda (#astrub), así que atrás y adelante funcionan, y el mapa y la lista la siguen. Entrar
// empuja hacia dentro y volver lo deshace. DOM sin React.

import { smoothUpdate } from '@/components/ui/view-transition'
import { zoneForHash } from '@/lib/achievements/metalogros-anchor'

import { pickCity } from './metalogros-cities'
import type { ZoneMap } from './metalogros-map'

const WIDE = '(min-width: 64rem)'
/** En el móvil, cuánto espera quieta la lista antes de mover el mapa. */
const FOLLOW_MS = 110
/** Lo que el navegador tarda en saltar por su cuenta al ancla de la URL. */
const ANCHOR_JUMP_MS = [0, 60, 300]

export interface Zones {
  /** La zona abierta, o `''`. */
  readonly current: string
  stop(): void
}

export function zones(
  root: HTMLElement,
  map: ZoneMap,
  {
    changed,
    searching,
    returned,
  }: {
    /** Ya se abrió o se cerró, antes de pintarse. */
    changed: (zone: string) => void
    /** Si la lista son resultados: el mapa no la sigue. */
    searching: () => boolean
    /** Se llega desde un logro de la zona: se deja como estaba. */
    returned: () => void
  },
): Zones {
  const wide = matchMedia(WIDE)
  const lists = root.querySelector<HTMLElement>('.wm__lists')!
  const inner = root.querySelector<HTMLElement>('.wm__zones')!
  const frame = root.querySelector<HTMLElement>('.wm__map')!
  const rows = [...root.querySelectorAll<HTMLAnchorElement>('.wm-row[data-zone]')]
  const sections = [...root.querySelectorAll<HTMLElement>('.wm-zone')]
  const sectionOf = (zone: string) => sections.find(({ id }) => id === zone)
  const rowOf = (zone: string) => rows.find((row) => row.dataset.zone === zone)
  // Cada ancla y sus formas viejas (#montaa-de-los-koalaks), al ancla de su zona.
  const anchors = new Map<string, string>(rows.map((row) => [row.dataset.zone!, row.dataset.zone!]))
  for (const row of rows) {
    for (const alias of row.dataset.aliases?.split(' ') ?? []) {
      if (alias && !anchors.has(alias)) anchors.set(alias, row.dataset.zone!)
    }
  }

  let current = ''
  let pinned: HTMLElement | null = null
  /** Dónde estaba la lista al entrar en la zona. */
  let left = 0

  const pin = (goal: HTMLElement | null) => {
    pinned = goal
    for (const button of root.querySelectorAll('.wm-goal__map')) {
      button.setAttribute('aria-pressed', String(button.parentElement === goal))
    }
    map.stops(goal)
  }
  const jump = (top: number) => scrollTo({ top, behavior: 'instant' })
  const toTop = () => {
    inner.scrollTop = 0
    // Bajo la cabecera de la web, donde se queda pegado el mapa.
    const under = parseFloat(getComputedStyle(frame).top) || 0
    if (!wide.matches) jump(root.getBoundingClientRect().top + scrollY - under)
  }

  function open(zone: string, { focus = false, still = false } = {}) {
    if (zone === current) return
    if (!current) left = wide.matches ? lists.scrollTop : scrollY
    current = zone
    root.dataset.open = zone
    for (const section of sections) {
      const on = section.id === zone
      section.toggleAttribute('data-on', on)
      // El título de la página no se ve mientras hay una zona abierta: el suyo hace de título.
      if (on) section.querySelector('h2')?.setAttribute('aria-level', '1')
    }
    pin(null)
    changed(zone)
    toTop()
    map.open(zone, { still })
    if (focus) sectionOf(zone)?.querySelector('h2')?.focus({ preventScroll: true })
  }

  function close(focus = false) {
    if (!current) return
    const zone = current
    current = ''
    delete root.dataset.open
    for (const section of sections) section.removeAttribute('data-on')
    pin(null)
    changed('')
    if (wide.matches) lists.scrollTop = left
    else jump(left)
    map.close(zone)
    if (focus) rowOf(zone)?.focus({ preventScroll: true })
  }

  const fromUrl = (options: { focus?: boolean; still?: boolean } = {}) => {
    const zone = zoneForHash(location.hash, anchors)
    // Otro ancla de la página («Saltar al contenido») no cierra nada.
    if (!zone) return location.hash.length > 1 ? undefined : close(options.focus)
    // Un enlace viejo con el ancla de Squarespace: la URL pasa a la de ahora, sin otra entrada.
    if (zone.rewrite) history.replaceState(history.state, '', `#${zone.anchor}`)
    open(zone.anchor, options)
  }
  const follow = () => {
    const entering = zoneForHash(location.hash, anchors) !== null
    smoothUpdate(() => fromUrl({ focus: true }), entering ? 'zona-entra' : 'zona-vuelve')
  }
  const go = (zone: string) => {
    if (zone === current) return
    history.pushState(null, '', zone ? `#${zone}` : location.pathname + location.search)
    follow()
  }

  // ---------- el ratón, el dedo y el teclado ----------
  const ZONE = '.wm-row[data-zone], .wm-pin, .wm-land, .wm-result[data-zone]'
  const zoneAt = (target: EventTarget | null) =>
    (target as Element).closest<HTMLElement | SVGElement>(ZONE)?.dataset.zone ?? ''
  const goalAt = (target: EventTarget | null) =>
    current ? (target as Element).closest<HTMLElement>('.wm-goal') : null

  const onClick = (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return
    const target = event.target as Element
    const chosen = target.closest<HTMLElement | SVGElement>(ZONE)
    // Un logro de los resultados también dice su zona, pero lleva a su página.
    const link = chosen?.closest('a')
    if (chosen && (!link || link.getAttribute('href')!.startsWith('#'))) {
      event.preventDefault()
      go(chosen.dataset.zone!)
    } else if (target.closest('.wm__back')) go('')
    else if (target.closest('.wm-goal__map')) {
      const goal = target.closest<HTMLElement>('.wm-goal')!
      pin(goal === pinned ? null : goal)
    }
  }
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || event.defaultPrevented || !current) return
    if (document.querySelector('dialog[open]')) return
    go('')
  }
  const onOver = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return
    if (!current) map.light(zoneAt(event.target))
    else map.stops(goalAt(event.target) ?? pinned)
  }
  const onFocus = (event: FocusEvent) => {
    const target = event.target as Element
    if (!target.matches(':focus-visible')) return
    if (current) map.stops(goalAt(target) ?? pinned)
    else if (zoneAt(target)) map.light(zoneAt(target))
  }
  const onLeave = () => !current && map.light('')

  // Atrás y adelante también se mueven, salvo que ya lo haya hecho el gesto del navegador.
  const onPopState = (event: PopStateEvent) => {
    if (event.hasUAVisualTransition) fromUrl({ focus: true })
    else follow()
  }

  // En el móvil el mapa va encima de la lista y mira a la zona que pasa por debajo.
  let timer: ReturnType<typeof setTimeout> | undefined
  let following = ''
  const onScroll = () => {
    if (wide.matches || current || searching()) return
    clearTimeout(timer)
    timer = setTimeout(() => {
      if (current || searching()) return
      const edge = frame.getBoundingClientRect().bottom
      const above = lists.getBoundingClientRect().top >= edge - 8
      const next = above
        ? undefined
        : rows.find((row) => row.offsetParent && row.getBoundingClientRect().top >= edge + 24)
      const zone = next?.dataset.zone ?? ''
      if (zone === following) return
      following = zone
      map.follow(zone)
    }, FOLLOW_MS)
  }

  root.addEventListener('click', onClick)
  root.addEventListener('pointerover', onOver)
  root.addEventListener('focusin', onFocus)
  root.addEventListener('pointerleave', onLeave)
  document.addEventListener('keydown', onKey)
  addEventListener('popstate', onPopState)
  addEventListener('scroll', onScroll, { passive: true })

  // ---------- al llegar ----------
  map.start()
  fromUrl({ still: true })
  // El navegador salta al ancla por su cuenta: se corrige mientras nadie haya movido la página.
  const jumps: ReturnType<typeof setTimeout>[] = []
  if (current) {
    let untouched = true
    for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown']) {
      addEventListener(type, () => (untouched = false), { once: true, passive: true })
    }
    const back = backFrom(sectionOf(current)!, document.referrer)
    const settle = () => {
      if (!untouched) return
      toTop()
      if (wide.matches) jump(0)
      back?.scrollIntoView({ block: 'center', behavior: 'instant' })
    }
    if (back) {
      returned()
      back.toggleAttribute('data-back', true)
    }
    settle()
    for (const ms of ANCHOR_JUMP_MS) jumps.push(setTimeout(settle, ms))
  }

  return {
    get current() {
      return current
    },
    stop() {
      root.removeEventListener('click', onClick)
      root.removeEventListener('pointerover', onOver)
      root.removeEventListener('focusin', onFocus)
      root.removeEventListener('pointerleave', onLeave)
      document.removeEventListener('keydown', onKey)
      removeEventListener('popstate', onPopState)
      removeEventListener('scroll', onScroll)
      clearTimeout(timer)
      jumps.forEach(clearTimeout)
    },
  }
}

/** Al volver de un logro o de una misión de alineamiento, su fila: queda a la vista y un momento encendida. */
function backFrom(section: HTMLElement, referrer: string): HTMLElement | null {
  let from: URL
  try {
    from = new URL(referrer)
  } catch {
    return null
  }
  if (from.origin !== location.origin) return null
  const link = [...section.querySelectorAll<HTMLAnchorElement>('.wm-goal > a, .wm-quests a')].find(
    (a) => a.pathname === from.pathname,
  )
  const goal = link?.closest<HTMLElement>('.wm-goal') ?? null
  // El de alineamiento, desplegado, y si se vuelve de una de sus misiones, con su ciudad.
  goal?.querySelector('details')?.toggleAttribute('open', true)
  if (link?.closest('li') !== goal) {
    pickCity(section, link?.closest<HTMLElement>('[data-of]')?.dataset.of)
  }
  return goal
}
