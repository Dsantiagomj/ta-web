// El mapa de /metalogros (docs/agents/design/achievements-dofus.md, Metalogros index): la cámara, el
// personaje de cada zona, su contorno y las paradas de sus logros. No sabe de la URL ni de la lista:
// eso es de metalogros-zones.ts, que le dice qué zona se abre. DOM sin React.

import { mapCamera } from '@/components/world-map/map-camera'
import { CITY_VIEWS, ZONE_FEET, ZONE_VIEWS, ZONE_WORLDS } from '@/lib/achievements/zone-places'
import { GLIDE_CSS, type View } from '@/lib/world-map/camera'

/** El contorno de cada zona y los nombres de dentro: [nombre, x, y, ancho] (build-territories.ts). */
type Lands = Record<string, { path: string; names: [string, number, number, number][] }>
const LANDS_URL = '/img/metalogros/contornos.json'

const SVG = 'http://www.w3.org/2000/svg'
const WIDE = '(min-width: 64rem)'
/** Lo que ocupa el personaje de la zona abierta, en la esquina: la zona se centra en lo que queda. */
const FIGURE_WIDE = 0.2
const FIGURE_PHONE = 0.3
const HEIGHT = 9664
const WIDTH = 10_000
/** Lo que se queda encendido el personaje que vuelve a su sitio. */
const LIT_MS = 900
const LEAVE_MS = 220
/** El tamaño de los nombres del mapa, en píxeles. */
const NAME = 13

/** «Alineamiento» se juega entre las dos ciudades. */
const landOf = (zone: string) => (zone === 'alineamiento' ? 'bonta-y-brakmar' : zone)
export const parseStops = (text: string | undefined): [number, number][] =>
  (text ?? '')
    .split(' ')
    .filter(Boolean)
    .map((stop) => stop.split(',').map(Number) as [number, number])

export interface ZoneMap {
  readonly view: View
  /** Abre una zona. `still`: sin vuelo, al llegar a la página. */
  open(zone: string, options?: { still?: boolean }): void
  close(zone: string): void
  /** Enciende una zona desde fuera (`''`, ninguna). */
  light(zone: string): void
  /** Las paradas de un logro de la zona abierta; sin él, las de la zona si es una historia. */
  stops(goal?: HTMLElement | null): void
  /** La ciudad elegida en Alineamiento, y quien la representa. */
  city(city: keyof typeof CITY_VIEWS, figure: string): void
  /** En el móvil, el mapa sigue a la lista. */
  follow(zone: string): void
  /** Atenúa las que no están en la búsqueda o en el nivel. */
  fade(keep: ((zone: string) => boolean) | null): void
  start(from?: View): void
  stop(): void
}

export function zoneMap(root: HTMLElement): ZoneMap {
  const $ = <T extends Element = HTMLElement>(selector: string, scope: ParentNode = root) =>
    scope.querySelector<T>(selector)!
  const map = $('.wm__map')
  const svg = $<SVGSVGElement>('.wm__svg')
  const own = $('.wm__own')
  const corner = $('.wm__figure')
  const pins = [...root.querySelectorAll<HTMLElement>('.wm-pin')].map((el) => ({
    el,
    zone: el.dataset.zone!,
    at: el.dataset.at!.split(',').map(Number) as [number, number],
  }))
  const pinOf = (zone: string) => pins.find((pin) => pin.zone === zone)?.el
  const section = (zone: string) => root.querySelector<HTMLElement>(`#${CSS.escape(zone)}`)
  const wide = matchMedia(WIDE)

  const shape = (className: string, parent: Element, tag = 'path') => {
    const el = document.createElementNS(SVG, tag)
    el.setAttribute('class', className)
    parent.append(el)
    return el
  }
  const cam = shape('wm-cam', svg, 'g')
  const veil = shape('wm-veil', cam)
  const landsBox = shape('wm-lands', cam, 'g')
  const glow = [shape('wm-glow wm-glow--edge', cam), shape('wm-glow wm-glow--line', cam)]
  const names = shape('wm-names', cam, 'g')
  const all = [shape('wm-stops wm-stops--edge', cam), shape('wm-stops wm-stops--line', cam)]
  const one = [shape('wm-stops wm-stops--one-edge', cam), shape('wm-stops wm-stops--one', cam)]
  const show = (els: Element[], on: boolean) =>
    els.forEach((el) => el.toggleAttribute('data-on', on))

  let lands: Lands = {}
  let current = ''
  let chosen: { city: keyof typeof CITY_VIEWS; figure: string } | undefined
  let lit = ''
  let arrived = false
  let stopped = false

  // ---------- la cámara ----------
  const camera = mapCamera({
    map: $('.wm__canvas'),
    world: $('.wm__world'),
    media: map.dataset.media ?? '',
    onMove: (scale) => {
      const [x, y] = camera.point([0, 0])
      cam.setAttribute('transform', `translate(${x} ${y}) scale(${scale})`)
      movePins(scale)
    },
    onResize: () => (current ? viewOf(current) : camera.whole()),
  })

  /** Los personajes no crecen con el mapa: un poco, para que no se amontonen al acercarse. */
  function movePins(scale: number) {
    const whole = camera.box.width / camera.whole()[2]
    const grow = Math.min(1.5, 0.86 + (scale / whole) * 0.14)
    const [left, top] = [
      camera.box.width / 2 - (WIDTH / 2) * whole,
      camera.box.height / 2 - (HEIGHT / 2) * whole,
    ]
    for (const { el, at } of pins) {
      const [x, y] = camera.point(at)
      el.style.transform = `translate(${x - left - at[0] * whole}px, ${y - top - at[1] * whole}px) scale(${grow})`
    }
  }

  /** Deja sitio al personaje de la esquina y no enseña nada fuera del mapa. */
  const beside = ([x, y, seen]: View): View => {
    const { width, height } = camera.box
    const taken = wide.matches ? FIGURE_WIDE : FIGURE_PHONE
    const w = Math.min(
      Math.max(seen / (1 - taken), (seen * 0.84 * width) / height),
      camera.whole()[2] * 1.12,
    )
    const h = (w * height) / width
    if (h > HEIGHT) return [Math.max(WIDTH / 2 - w * 0.06, WIDTH - w / 2), HEIGHT / 2, w]
    return [x - (w * taken) / 2, Math.min(Math.max(y, h / 2), HEIGHT - h / 2), w]
  }

  const hasCities = (zone: string) => !!section(zone)?.querySelector('.wm-cities')
  const goalsOf = (zone: string) =>
    [...(section(zone)?.querySelectorAll<HTMLElement>('.wm-goal') ?? [])].map((goal) =>
      parseStops(goal.dataset.stops),
    )

  /** Dónde mira al abrir una zona; una historia, donde caben todas sus paradas. */
  function viewOf(zone: string): View {
    if (chosen && hasCities(zone)) return beside(CITY_VIEWS[chosen.city])
    const known = ZONE_VIEWS[landOf(zone)]
    if (known) return beside(known)
    const feet = ZONE_FEET[zone]
    // Con mundo propio se entra por su portal: el mapa de dentro llena la ventana.
    if (feet && zone in ZONE_WORLDS) return [feet[0], feet[1] - 300, 1100]
    const stops = goalsOf(zone).flat()
    if (stops.length < 2) return camera.whole()
    const xs = stops.map(([x]) => x)
    const ys = stops.map(([, y]) => y)
    const [left, right, top, bottom] = [
      Math.min(...xs),
      Math.max(...xs),
      Math.min(...ys),
      Math.max(...ys),
    ]
    const { width, height } = camera.box
    const w = Math.max(2600, (right - left) * 1.35, ((bottom - top) * 1.35 * width) / height)
    return beside([(left + right) / 2, (top + bottom) / 2, w])
  }

  // ---------- lo que se dibuja encima ----------
  const paintGlow = (zone: string) => {
    const path = zone && lands[landOf(zone)]?.path
    if (path) for (const el of glow) el.setAttribute('d', path)
    show(glow, !!path)
  }
  const dots = (stops: readonly number[][]) => stops.map(([x, y]) => `M${x} ${y}h0`).join('')
  const unique = (stops: [number, number][]) => [
    ...new Map(stops.map((stop) => [stop.join(), stop])).values(),
  ]

  function stops(goal?: HTMLElement | null) {
    const mine = goal ? parseStops(goal.dataset.stops) : []
    // En una zona ya se ve su contorno: solo las de un logro. En una historia, todas.
    const story = !!current && !ZONE_VIEWS[landOf(current)] && !(current in ZONE_WORLDS)
    const every = current && (mine.length > 0 || story) ? unique(goalsOf(current).flat()) : []
    const on = arrived && every.length > 0 && !section(current)?.dataset.own
    if (on) for (const el of all) el.setAttribute('d', dots(every))
    show(all, on)
    for (const el of all) el.toggleAttribute('data-behind', mine.length > 0)
    if (mine.length > 0) for (const el of one) el.setAttribute('d', dots(mine))
    show(one, on && mine.length > 0)
  }

  /** Los nombres de dentro, de la subzona más ancha a la menos, sin que se pisen a esa escala. */
  function paintNames(zone: string) {
    const list = lands[zone]?.names
    show([names], false)
    if (!list || !ZONE_VIEWS[zone]) return
    const scale = camera.box.width / viewOf(zone)[2]
    ;(names as SVGElement).style.setProperty('--size', `${NAME / scale}px`)
    const placed: [number, number, number][] = []
    names.replaceChildren()
    for (const [name, x, y] of [...list].sort((a, b) => b[3] - a[3])) {
      const width = (name.length * NAME * 0.6 + 10) / scale
      const height = (NAME + 10) / scale
      const hit = placed.some(
        ([px, py, pw]) => Math.abs(px - x) < (width + pw) / 2 && Math.abs(py - y) < height,
      )
      if (hit) continue
      placed.push([x, y, width])
      const text = shape('', names, 'text')
      text.setAttribute('x', String(x))
      text.setAttribute('y', String(y))
      text.textContent = name
    }
    show([names], true)
  }

  function paintVeil(zone: string) {
    const path = zone && zone !== 'alineamiento' ? lands[zone]?.path : ''
    // Oscurece lo de fuera; sin su contorno, nada.
    if (path) veil.setAttribute('d', `M0 0H${WIDTH}V${HEIGHT}H0Z${path}`)
    show([veil], !!path)
  }

  /** El mapa propio de la zona, si lo tiene. Se queda puesto por si se vuelve a abrir. */
  function paintOwn(zone: string) {
    const files = section(zone)?.dataset.own?.split(' ')
    if (files && !own.querySelector(`[data-zone="${zone}"]`)) {
      const box = document.createElement('div')
      box.className = 'wm-own'
      box.dataset.zone = zone
      box.toggleAttribute('data-many', files.length > 1)
      box.append(
        ...files.map((src) => {
          const pane = document.createElement('span')
          const img = new Image()
          img.alt = ''
          img.src = src
          pane.append(img)
          return pane
        }),
      )
      own.append(box)
      // Un fotograma apagado, para que entre con su transición.
      box.getBoundingClientRect()
    }
    for (const box of own.children) {
      box.toggleAttribute('data-on', (box as HTMLElement).dataset.zone === zone)
    }
  }

  // ---------- el personaje de la zona abierta ----------
  const leave = (figure: Element) => {
    figure.toggleAttribute('data-leaving', true)
    setTimeout(() => figure.remove(), LEAVE_MS)
  }
  const standing = () => corner.querySelector<HTMLElement>(':scope > :not([data-leaving])')
  const bodyOf = (zone: string) =>
    root.querySelector<HTMLElement>(`.wm-row[data-zone="${CSS.escape(zone)}"] .wm-row__f`)

  /** Su retrato en la lista o, en Alineamiento, quien manda en la ciudad elegida. */
  function pictureOf(zone: string): HTMLElement | undefined {
    if (!chosen || !hasCities(zone)) {
      return bodyOf(zone)?.querySelector('picture')?.cloneNode(true) as HTMLElement | undefined
    }
    const picture = document.createElement('picture')
    const img = new Image()
    img.alt = ''
    img.src = chosen.figure
    picture.append(img)
    return picture
  }

  /** Crece desde donde estaba en el mapa, al paso de la cámara. */
  function bringFigure(zone: string, length: number) {
    const old = standing()
    if (old) leave(old)
    const body = bodyOf(zone)
    const picture = pictureOf(zone)
    const img = picture?.querySelector('img')
    if (!picture || !img) return
    img.loading = 'eager'
    img.sizes = '(min-width: 64rem) 320px, 160px'
    for (const source of picture.querySelectorAll('source')) source.sizes = img.sizes
    picture.className = ''
    picture.toggleAttribute('data-low', body!.hasAttribute('data-low'))
    corner.append(picture)
    if (!length) return
    const from = pinOf(zone)?.querySelector('.wm-pin__f img')?.getBoundingClientRect()
    const to = img.getBoundingClientRect()
    const start =
      from?.height && to.height
        ? {
            transform: `translate(${from.left - to.left}px, ${from.bottom - to.bottom}px) scale(${from.height / to.height})`,
          }
        : { transform: 'translateX(-30%)', opacity: 0 }
    img.animate([start, { transform: 'none', opacity: 1 }], { duration: length, easing: GLIDE_CSS })
  }

  /** Y vuelve a él: a donde estará su sitio cuando la cámara termine de alejarse. */
  function returnFigure(zone: string, to: View, length: number) {
    const picture = standing()
    const img = picture?.querySelector('img')
    const pin = pinOf(zone)
    const small = pin?.querySelector<HTMLElement>('.wm-pin__f img')
    const back = () => {
      if (current !== zone) pin?.removeAttribute('data-away')
    }
    if (!picture || !img || !length || !small?.offsetHeight) {
      if (picture) leave(picture)
      return back()
    }
    const scale = camera.box.width / to[2]
    const at = ZONE_FEET[zone]!
    const window = map.getBoundingClientRect()
    const from = img.getBoundingClientRect()
    const x = window.left + camera.box.width / 2 + (at[0] - to[0]) * scale - small.offsetWidth / 2
    const y = window.top + camera.box.height / 2 + (at[1] - to[1]) * scale
    picture.toggleAttribute('data-leaving', true)
    img.animate(
      [
        { transform: 'none' },
        {
          transform: `translate(${x - from.left}px, ${y - from.bottom}px) scale(${small.offsetHeight / from.height})`,
        },
      ],
      { duration: length, easing: GLIDE_CSS, fill: 'forwards' },
    ).onfinish = () => {
      if (!picture.isConnected) return
      picture.remove()
      back()
      if (current || lit) return
      light(zone)
      setTimeout(() => {
        if (current || lit !== zone || root.querySelector(`.wm-row[data-zone="${zone}"]:hover`))
          return
        light('')
      }, LIT_MS)
    }
  }

  // ---------- lo que pide la lista ----------
  function light(zone: string) {
    if (zone === lit) return
    lit = zone
    for (const { el, zone: own } of pins) el.toggleAttribute('data-lit', own === zone)
    for (const row of root.querySelectorAll<HTMLElement>('.wm-row[data-zone]')) {
      row.toggleAttribute('data-lit', row.dataset.zone === zone)
    }
    if (!current) paintGlow(zone)
  }

  const arrive = (zone: string) => () => {
    if (current !== zone) return
    arrived = true
    stops()
    paintNames(zone)
    paintOwn(zone)
  }

  function open(zone: string, { still = false } = {}) {
    current = zone
    arrived = false
    for (const { el, zone: own } of pins) el.toggleAttribute('data-away', own === zone)
    for (const left of corner.querySelectorAll('[data-leaving]')) left.remove()
    paintGlow(zone)
    paintVeil(zone)
    show([names], false)
    stops()
    for (const box of own.children) box.removeAttribute('data-on')
    if (still) {
      camera.set(viewOf(zone))
      bringFigure(zone, 0)
      arrive(zone)()
    } else bringFigure(zone, camera.fly(viewOf(zone), arrive(zone)))
  }

  /** Otra ciudad: el mapa vuela a ella y sale quien la representa. */
  function city(next: keyof typeof CITY_VIEWS, figure: string) {
    if (chosen?.city === next) return
    chosen = { city: next, figure }
    if (current && hasCities(current)) open(current)
  }

  function close(zone: string) {
    current = ''
    arrived = false
    lit = ''
    paintVeil('')
    paintGlow('')
    show([names], false)
    stops()
    for (const box of own.children) box.removeAttribute('data-on')
    for (const { el, zone: own } of pins) {
      el.removeAttribute('data-lit')
      if (own !== zone) el.removeAttribute('data-away')
    }
    const whole = camera.whole()
    returnFigure(zone, whole, camera.fly(whole))
  }

  function follow(zone: string) {
    light(zone)
    const known = ZONE_VIEWS[zone]
    const feet = ZONE_FEET[zone]
    if (known) camera.fly([known[0], known[1], Math.max(3400, known[2] * 1.5)])
    else if (feet) camera.fly([feet[0], feet[1] - 500, 3400])
    else camera.fly(camera.whole())
  }

  // Los contornos llegan después que la página: son 18 KB que no hacen falta para verla.
  void fetch(LANDS_URL, { priority: 'low' })
    .then((response) => (response.ok ? (response.json() as Promise<Lands>) : {}))
    .catch((): Lands => ({}))
    .then((found) => {
      if (stopped) return
      lands = found
      for (const [zone, { path }] of Object.entries(found)) {
        const el = shape('wm-land', landsBox)
        el.setAttribute('d', path)
        el.setAttribute('data-zone', zone)
        el.toggleAttribute('data-full', pinOf(zone)?.hasAttribute('data-full') ?? false)
      }
      paintGlow(current || lit)
      paintVeil(current)
      if (arrived) paintNames(current)
    })

  return {
    get view() {
      return camera.view
    },
    open,
    close,
    light,
    stops,
    city,
    follow,
    fade(keep) {
      for (const { el, zone } of pins) el.toggleAttribute('data-dim', !!keep && !keep(zone))
    },
    start: (from) => camera.set(from ?? camera.whole()),
    stop() {
      stopped = true
      camera.stop()
      svg.replaceChildren()
      own.replaceChildren()
      corner.replaceChildren()
    },
  }
}
