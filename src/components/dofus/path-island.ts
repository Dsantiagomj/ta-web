// La guía de un Dofus con JavaScript (DESIGN.md, Dofus guide page): dibuja el camino de puntos entre
// las misiones, cambia el paisaje con la que se lee, dice en qué parada vas y abre lo que hace falta
// en un panel. Fuera de React: el servidor ya pintó la página entera y aquí solo se mide y se marca.

import { smoothUpdate } from '@/components/ui/view-transition'
import { ARRIVAL_PLACE_ID } from '@/lib/dofus-guides/travel'

import { FULL_WIDTH } from './PlaceImage'
import { throughPoints, WALKED_EVENT, type TrailPoint } from './trail'

/** Desde aquí la escena va detrás, con el nombre a la izquierda y el camino a la derecha. */
const WIDE = '(min-width: 64rem)'
/** A qué altura de la ventana se lee: lo que la pasa por arriba es donde vas. */
const READING_LINE = 0.52

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const all = (root: ParentNode, selector: string) => [
  ...root.querySelectorAll<HTMLElement>(selector),
]

/** Un punto de un elemento dentro de la guía. offset* no ve las animaciones. */
function pointIn(root: HTMLElement, element: HTMLElement, down = 0.5): [number, number] {
  let x = element.offsetWidth / 2
  let y = element.offsetHeight * down
  let box: HTMLElement | null = element
  while (box && box !== root) {
    x += box.offsetLeft
    y += box.offsetTop
    box = box.offsetParent as HTMLElement | null
  }
  return [x, y]
}

// ---------- el camino de puntos ----------

/** Por los pies de cada personaje, por la izquierda de lo que Torre dice entre medias. */
function questPoints(root: HTMLElement, wide: boolean) {
  const points: TrailPoint[] = []
  /** En qué punto está cada misión. */
  const feet: number[] = []
  for (const element of all(
    root,
    '.dpath .dquest__npc, .dpath .dstop__note, .dpath .dstop__head',
  )) {
    if (element.matches('.dquest__npc')) {
      feet.push(points.length)
      points.push(pointIn(root, element, element.matches('.dquest__npc--icon') ? 0.5 : 0.97))
      continue
    }
    const [center, top] = pointIn(root, element, 0)
    const bottom = top + element.offsetHeight
    if (element.matches('.dstop__head')) {
      // En una columna, el camino se corta en el nombre de cada parada.
      const last = points.at(-1)
      if (!wide && last) points.push([last[0], top - 12], [last[0], bottom + 12, true])
      continue
    }
    const pad = parseFloat(getComputedStyle(element).paddingLeft)
    // Una nota sin misiones encima no tiene hueco a su izquierda.
    if (!pad || points.length === 0) continue
    const x = center - element.offsetWidth / 2 + pad * 0.45
    points.push([x, top], [x, bottom])
  }
  return { points, feet }
}

/** El final: rodea el huevo y llega a su pie; en una columna, baja hasta él. */
function toEgg(root: HTMLElement, wide: boolean, [fromX, fromY]: TrailPoint): string {
  const end = root.querySelector<HTMLElement>('.dend')!
  const [, endTop] = pointIn(root, end, 0)
  if (!wide) {
    const x = root.offsetWidth / 2
    const y = endTop + 90
    const half = Math.min(100, (y - fromY) / 2)
    return `C${fromX} ${fromY + half} ${x} ${y - half} ${x} ${y}`
  }
  const egg = root.querySelector<HTMLElement>('.dback__egg')!
  const stage = root.querySelector<HTMLElement>('.dback__stage')!
  const way = root.querySelector<HTMLElement>('.dend__way')!
  const width = egg.offsetWidth
  // La escena acaba quieta en el fondo de la guía: ahí está el huevo al llegar.
  const x = pointIn(root, egg)[0] + width * 0.3
  const y =
    root.offsetHeight - stage.offsetHeight + egg.offsetTop + egg.offsetHeight / 2 + width * 0.36
  const turnX = pointIn(root, way)[0] - way.offsetWidth / 2 + 78
  const turnY = endTop + 60
  const half = Math.min(160, (turnY - fromY) / 2)
  return (
    `C${fromX} ${fromY + half} ${turnX} ${turnY - half} ${turnX} ${turnY}` +
    `C${turnX} ${turnY + 220} ${x + width * 0.9} ${y + 40} ${x} ${y}`
  )
}

/** Cuántas misiones seguidas llevas; todas, si no falta ninguna. */
function walked(root: HTMLElement): number {
  const rows = all(root, '.dpath .dquest')
  const next = rows.findIndex((row) => row.dataset.q && !row.hasAttribute('data-done'))
  return next < 0 ? rows.length : next
}

function drawPath(root: HTMLElement, wide: boolean) {
  const trail = root.querySelector('.dtrail')!
  const line = trail.querySelector('path')!
  const { points, feet } = questPoints(root, wide)
  const [first] = points
  const last = points.at(-1)
  if (!first || !last) return line.setAttribute('d', '')
  const arrival = root.querySelector<HTMLElement>('.darr')!
  const start = wide ? pointIn(root, arrival, 1)[1] - 40 : first[1] - 40
  const from: TrailPoint = [first[0], start]
  const whole = throughPoints([from, ...points]) + toEgg(root, wide, last)
  line.setAttribute('d', whole)

  // Con Premium, lo andado: hasta la misión que sigue o, sin que falte ninguna, hasta el huevo.
  if (!root.hasAttribute('data-who')) return
  let done = trail.querySelector('.dtrail__done')
  if (!done) {
    done = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    done.classList.add('dtrail__done')
    trail.append(done)
  }
  const count = walked(root)
  const part = count ? throughPoints([from, ...points.slice(0, (feet[count] ?? 0) + 1)]) : ''
  done.setAttribute('d', count === feet.length ? whole : part)
}

// ---------- los paisajes ----------

function sceneImage(srcSet: string) {
  const image = new Image()
  image.alt = ''
  image.sizes = FULL_WIDTH
  image.srcset = srcSet
  return image
}

/** El lugar de la misión que se lee sobre el del Dofus; el siguiente se pide antes de llegar. */
function sceneLayers(root: HTMLElement, scenes: readonly string[]) {
  const places = root.querySelector<HTMLElement>('.dback__places')!
  const layers = new Map([['', places.firstElementChild as HTMLElement]])
  let wanted = ''
  let shown: string | undefined
  /** El lugar de la misión de la que se vuelve, puesto antes de pintar: sobra al cambiar a otro. */
  const preset = document.getElementById(ARRIVAL_PLACE_ID)
  const layer = (scene: string) => {
    const ready = layers.get(scene)
    if (ready) return ready
    const place = document.createElement('div')
    place.className = 'dback__place'
    place.append(sceneImage(scenes[Number(scene)]!))
    places.append(place)
    layers.set(scene, place)
    return place
  }
  const show = async (scene: string) => {
    if (scene === wanted) return
    wanted = scene
    await layer(scene)
      .querySelector('img')
      ?.decode()
      .catch(() => undefined)
    if (wanted !== scene) return
    if (shown !== undefined || !scene) preset?.remove()
    shown = scene
    for (const [key, place] of layers) place.toggleAttribute('data-on', key === scene)
  }
  return { show, warm: layer }
}

/** En una columna, el lugar de la primera misión va detrás del nombre de cada parada. */
function stopPlaces(root: HTMLElement, scenes: readonly string[]) {
  for (const stop of all(root, '.dstop')) {
    const scene = stop.querySelector<HTMLElement>('.dquest[data-scene]')?.dataset.scene
    if (!scene || stop.querySelector('.dstop__place')) continue
    const place = document.createElement('div')
    const image = sceneImage(scenes[Number(scene)]!)
    image.loading = 'lazy'
    place.className = 'dstop__place'
    place.ariaHidden = 'true'
    place.append(image)
    stop.prepend(place)
  }
}

// ---------- lo que hace falta ----------

/** La lista larga, que se abre; y el panel, que copia la lista la primera vez que se abre. */
function needs(root: HTMLElement, { signal }: AbortController) {
  const section = root.querySelector<HTMLElement>('.dprep__needs')
  const list = section?.querySelector<HTMLElement>('.dneeds')
  if (!section || !list) return

  const more = section.querySelector<HTMLButtonElement>('.dprep__more')
  if (more) {
    const label = more.querySelector('span')!
    const closed = label.textContent
    const open = (on: boolean) => {
      section.toggleAttribute('data-open', on)
      more.setAttribute('aria-expanded', String(on))
      label.textContent = on ? more.dataset.less! : closed
    }
    more.addEventListener(
      'click',
      () => smoothUpdate(() => open(!section.hasAttribute('data-open')), 'necesitas'),
      { signal },
    )
    // Con el teclado se llega a filas que no se ven: la lista se abre sola.
    list.addEventListener(
      'focusin',
      () => {
        if (!section.hasAttribute('data-open')) open(true)
      },
      { signal },
    )
  }

  const panel = root.querySelector<HTMLDialogElement>('.dpanel')!
  root.querySelector('.dbar__needs')!.addEventListener(
    'click',
    () => {
      const body = panel.querySelector('.dpanel__list')!
      if (!body.hasChildNodes()) {
        const copy = list.cloneNode(true) as HTMLElement
        copy.removeAttribute('id')
        for (const element of all(copy, '[id]')) element.removeAttribute('id')
        for (const element of all(copy, '[aria-labelledby]')) {
          element.removeAttribute('aria-labelledby')
        }
        body.append(copy)
      }
      panel.showModal()
    },
    { signal },
  )
  panel.addEventListener(
    'click',
    (event) => {
      const target = event.target as Element
      if (target === panel || target.closest('.dpanel__x')) panel.close()
    },
    { signal },
  )
}

// ---------- ¿cuál sigue? ----------

/** El huevo señalado, con el ratón o el teclado, dice cuál es; al salir, el que sigue. */
function whichNext(root: HTMLElement, { signal }: AbortController) {
  const row = root.querySelector<HTMLElement>('.deggs')
  if (!row) return
  const caption = root.querySelector('.dend__which')!
  const next = row.querySelector<HTMLElement>('[data-next]')!
  const say = (egg: HTMLElement) => {
    caption.querySelector('b')!.textContent = egg.title
    caption.querySelector('span')!.textContent = egg.dataset.meta!
  }
  for (const egg of all(row, 'a')) {
    egg.addEventListener('pointerenter', () => say(egg), { signal })
    egg.addEventListener('focus', () => say(egg), { signal })
  }
  row.addEventListener('pointerleave', () => say(next), { signal })
  row.addEventListener('focusout', () => say(next), { signal })
  row.scrollLeft = next.offsetLeft - row.clientWidth / 2 + next.offsetWidth / 2
}

// ---------- la guía ----------

/** Arranca la isla en una guía ya pintada; devuelve cómo apagarla. `scenes`, los srcset. */
export function startPathIsland(root: HTMLElement, scenes: readonly string[]): () => void {
  const wide = matchMedia(WIDE)
  const control = new AbortController()
  const { signal } = control
  const layers = sceneLayers(root, scenes)
  const arrival = root.querySelector<HTMLElement>('.darr')!
  const end = root.querySelector<HTMLElement>('.dend')!
  const path = root.querySelector<HTMLElement>('.dpath')
  // De arriba abajo, qué lugar se ve desde cada sitio: el del Dofus al llegar y al final.
  const views = [
    { at: arrival, scene: '' },
    ...all(root, '.dquest[data-scene]').map((at) => ({ at, scene: at.dataset.scene! })),
    { at: end, scene: '' },
  ]
  const links = all(root, '.dbar__stops a') as HTMLAnchorElement[]
  const stops = links.map((link) => document.getElementById(link.hash.slice(1)))
  let current = -1

  /** La última que pasó la línea de lectura; la primera, si ninguna. */
  const reached = (elements: readonly (Element | null)[]) => {
    const line = innerHeight * READING_LINE
    let last = 0
    elements.forEach((element, index) => {
      if (index && element && element.getBoundingClientRect().top < line) last = index
    })
    return last
  }

  const mark = (index: number) => {
    if (index === current) return
    current = index
    links.forEach((link, at) => {
      if (at === index) link.setAttribute('aria-current', 'step')
      else link.removeAttribute('aria-current')
    })
    const strip = root.querySelector<HTMLElement>('.dbar__stops')!
    const item = links[index]?.parentElement
    if (!item || strip.scrollWidth <= strip.clientWidth) return
    strip.scrollTo({
      left: item.offsetLeft + item.offsetWidth - strip.clientWidth / 2,
      behavior: still() ? 'instant' : 'smooth',
    })
  }

  const look = () => {
    if (wide.matches) {
      const index = reached(views.map((view) => view.at))
      void layers.show(views[index]!.scene)
      const following = views[index + 1]?.scene
      if (scrollY > 60 && following) layers.warm(following)
    } else stopPlaces(root, scenes)
    mark(reached(stops))
    root.toggleAttribute(
      'data-walking',
      (path ?? end).getBoundingClientRect().top < innerHeight / 2,
    )
  }

  let frame = 0
  const onScroll = () => {
    frame ||= requestAnimationFrame(() => {
      frame = 0
      look()
    })
  }
  const draw = () => drawPath(root, wide.matches)
  const resized = new ResizeObserver(draw)
  resized.observe(root)
  void document.fonts.ready.then(draw)
  root.addEventListener(WALKED_EVENT, draw, { signal })
  window.addEventListener('scroll', onScroll, { passive: true, signal })
  window.addEventListener('resize', onScroll, { signal })
  needs(root, control)
  whichNext(root, control)
  look()

  return () => {
    control.abort()
    resized.disconnect()
    cancelAnimationFrame(frame)
  }
}
