// El mapa de todas las guías: la cámara vuela por el mapamundi hasta la zona elegida. Todo se
// mueve con transform: cada pieza sabe su sitio en el mapa y la cámara, qué trozo se ve.
import { wake } from '../scene-ui'
import { isStill, startTabs } from '../tabs-ui'
import { WORLD, WORLD_VIEWS } from './views'

/** Dónde mira: el centro, en unidades del mapa, y los píxeles por unidad. */
interface Camera {
  x: number
  y: number
  z: number
}

interface Piece {
  el: HTMLElement
  x: number
  y: number
  /** Unidades del mapa por píxel suyo; un letrero no crece. */
  unit?: number
  flight?: Animation
}

interface Flight {
  from: Camera
  to: Camera
  /** Cuánto se aleja a mitad de camino. */
  hop: number
  ms: number
  begin: number
}

/** Los fotogramas de un vuelo. */
const FRAMES = 30
/** Lo que se espera a la imagen de cerca antes de salir sin ella. */
const PATIENCE = 450

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2)
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

const load = async (img: HTMLImageElement | null | undefined) => {
  if (!img) return
  wake(img)
  // Si no baja, el mapa de lejos sirve igual.
  await img.decode().catch(() => {})
}

export function start(section: HTMLElement): () => void {
  const stop = new AbortController()
  const { signal } = stop
  const sky = section.querySelector<HTMLElement>('.world__sky')!
  const list = section.querySelector<HTMLElement>('.world__list')!
  const panels = section.querySelector<HTMLElement>('.world__panels')!
  const map = sky.querySelector<HTMLImageElement>('.world__map')!
  const zones = [...sky.querySelectorAll<HTMLImageElement>('.world__zone')]
  const own = [...sky.querySelectorAll<HTMLImageElement>('.world__own')]
  const pins = [...sky.querySelectorAll<HTMLElement>('.world__pin')]
  const viewOf = (anchor = '') => WORLD_VIEWS[anchor]

  const pieces: Piece[] = [
    { el: map, x: 0, y: 0, unit: WORLD.width / 2400 },
    ...zones.map((el) => {
      const [x, y, span] = viewOf(el.dataset.of)
      const width = span * 1.12
      return { el, x: x - width / 2, y: y - span * 0.36, unit: width / 1760 }
    }),
    ...pins.map((el) => {
      const [x, y] = viewOf(el.dataset.pin)
      return { el, x, y }
    }),
  ]

  let now: Camera | null = null
  let flight: Flight | null = null

  const everything = (): Camera => ({
    x: 5300,
    y: 4700,
    z: Math.max(sky.clientWidth / WORLD.width, sky.clientHeight / WORLD.height),
  })
  /** La zona queda en el hueco que dejan la ficha y las miniaturas. */
  const lookAt = (anchor = ''): Camera => {
    const view = viewOf(anchor)
    if (!view) return everything()
    const [x, y, span] = view
    const [width, height] = [sky.clientWidth, sky.clientHeight]
    const z = Math.max(width / span, height / (0.62 * span))
    const [right, down] = innerWidth < 1024 ? [0.1, 0.12] : [0.13, 0.04]
    return { x: x + (right * width) / z, y: y + (down * height) / z, z }
  }
  /** Nunca se ve más allá del papel. */
  const inside = ({ x, y, z }: Camera): Camera => {
    const [halfX, halfY] = [sky.clientWidth / 2 / z, sky.clientHeight / 2 / z]
    return {
      z,
      x: clamp(x, halfX, WORLD.width - halfX),
      y: clamp(y, halfY, WORLD.height - halfY),
    }
  }
  const at = ({ x, y, unit }: Piece, camera: Camera) => {
    const left = (x - camera.x) * camera.z + sky.clientWidth / 2
    const top = (y - camera.y) * camera.z + sky.clientHeight / 2
    const scale = unit ? (unit * camera.z).toFixed(5) : 1
    return `translate(${left.toFixed(2)}px, ${top.toFixed(2)}px) scale(${scale})`
  }

  /** Un letrero que caería debajo de la ficha o de las miniaturas no se enseña. */
  const uncover = (camera: Camera) => {
    const box = sky.getBoundingClientRect()
    const over = [section.querySelector('.world__panel[data-on] .world__card'), list].flatMap(
      (el) => el?.getBoundingClientRect() ?? [],
    )
    for (const { el, x, y, unit } of pieces) {
      if (unit) continue
      const left = box.left + (x - camera.x) * camera.z + box.width / 2
      const top = box.top + (y - camera.y) * camera.z + box.height / 2
      const half = (el.firstElementChild as HTMLElement).offsetWidth / 2 + 8
      el.classList.toggle(
        'is-under',
        over.some(
          (rect) =>
            left + half > rect.left &&
            left - half < rect.right &&
            top + 8 > rect.top &&
            top - 48 < rect.bottom,
        ),
      )
    }
  }
  const settle = (camera: Camera) => {
    now = camera
    uncover(camera)
    for (const piece of pieces) piece.el.style.transform = at(piece, camera)
  }
  const cancel = () => {
    for (const piece of pieces) piece.flight?.cancel()
    flight = null
  }

  /** Por dónde va un vuelo: se aleja a mitad de camino, más cuanto más lejos va. */
  const along = ({ from, to, hop }: Flight, t: number): Camera => {
    const e = ease(t)
    const z = Math.exp(Math.log(from.z) + Math.log(to.z / from.z) * e)
    return inside({
      z: Math.max(z * (1 - hop * Math.sin(Math.PI * e)), everything().z),
      x: from.x + (to.x - from.x) * e,
      y: from.y + (to.y - from.y) * e,
    })
  }
  const fly = (target: Camera) => {
    const to = inside(target)
    const from = flight
      ? along(flight, Math.min(1, (performance.now() - flight.begin) / flight.ms))
      : now
    cancel()
    if (!from || isStill()) return settle(to)
    const far =
      (Math.hypot(to.x - from.x, to.y - from.y) * Math.min(to.z, from.z)) / sky.clientWidth
    const next: Flight = {
      from,
      to,
      hop: Math.min(0.6, far * 0.4),
      ms: Math.min(1700, 900 + far * 450),
      begin: performance.now(),
    }
    const path = Array.from({ length: FRAMES + 1 }, (_, i) => along(next, i / FRAMES))
    settle(to)
    flight = next
    for (const piece of pieces)
      piece.flight = piece.el.animate(
        path.map((camera) => ({ transform: at(piece, camera) })),
        { duration: next.ms },
      )
    pieces[0].flight!.finished.then(
      () => {
        if (flight === next) flight = null
      },
      () => {},
    )
  }

  const near = (anchor?: string) =>
    load([...zones, ...own].find((img) => img.dataset.of === anchor))

  let turn = 0
  const go = async (anchor = '') => {
    const mine = ++turn
    if (!now) return
    await Promise.race([near(anchor), new Promise((done) => setTimeout(done, PATIENCE))])
    if (mine !== turn || signal.aborted) return
    sky.toggleAttribute('data-own', !viewOf(anchor))
    for (const img of own) img.classList.toggle('is-on', img.dataset.of === anchor)
    for (const pin of pins) pin.classList.toggle('is-on', pin.dataset.pin === anchor)
    fly(lookAt(anchor))
  }

  const tabs = startTabs(list, signal, (tab) => {
    section.dataset.ready = ''
    void go(tab.dataset.zone)
  })
  const chosen = () => tabs.current.dataset.zone
  // La imagen de cerca se pide al apuntar a su miniatura.
  for (const event of ['pointerover', 'focusin'])
    list.addEventListener(
      event,
      ({ target }) => {
        const tab = (target as Element).closest<HTMLElement>('[data-zone]')
        if (tab && now) void near(tab.dataset.zone)
      },
      { signal },
    )
  sky.addEventListener(
    'click',
    ({ target }) => {
      const anchor = (target as Element).closest<HTMLElement>('[data-pin]')?.dataset.pin
      const tab = tabs.tabs.find((each) => each.dataset.zone === anchor)
      if (tab) tabs.pick(tab)
    },
    { signal },
  )

  // En el celular, deslizar sobre el mapa pasa a la zona de al lado.
  let touch: Touch | null = null
  panels.addEventListener('touchstart', (event) => (touch = event.touches[0]), {
    signal,
    passive: true,
  })
  panels.addEventListener(
    'touchend',
    ({ changedTouches: [end] }) => {
      if (!touch) return
      const [dx, dy] = [end.clientX - touch.clientX, end.clientY - touch.clientY]
      touch = null
      if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return
      const { tabs: all, current } = tabs
      const next = all.indexOf(current) + (dx < 0 ? 1 : -1)
      tabs.pick(all[(next + all.length) % all.length])
    },
    { signal, passive: true },
  )

  // Se ve entero y, al llegar a él, baja a la primera zona.
  settle(inside(everything()))
  void load(map)
  void near(chosen())
  const arrived = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return
      arrived.disconnect()
      void load(map).then(() => setTimeout(() => void go(chosen()), 350))
    },
    // Cuando el mapa pasa de media pantalla, mida lo que mida.
    { rootMargin: '0px 0px -45%' },
  )
  arrived.observe(section.querySelector('.world__stage')!)
  const resized = new ResizeObserver(() => {
    cancel()
    settle(inside(turn ? lookAt(chosen()) : everything()))
  })
  resized.observe(sky)

  return () => {
    stop.abort()
    arrived.disconnect()
    resized.disconnect()
    cancel()
  }
}
