// La cámara del mapa del mundo en la página: mueve el dibujo y le pone las teselas nítidas donde se
// para. La usa /metalogros (la página de un logro encuadra su mapa con CSS); la cuenta del vuelo es de
// src/lib/world-map/camera.ts. DOM sin React, para islas.

import { levelFor, tilesIn, worldById } from '@/lib/guides/worlds'
import { flight, flightMs, glide, place, type Size, type View } from '@/lib/world-map/camera'

const WORLD = worldById(1)!
/** Cuánto espera quieta antes de pedir las teselas. */
const SETTLE_MS = 60
/** En qué parte del vuelo se da por llegada: nada se pinta a mitad de camino. */
const ARRIVED = 0.8

export interface MapCamera {
  readonly view: View
  /** Lo que mide la ventana del mapa. */
  readonly box: Size
  /** El mapa entero, como lo coloca el CSS antes de que llegue JavaScript. */
  whole(): View
  /** El píxel de la ventana donde cae un punto del mapa. */
  point(at: readonly number[]): [number, number]
  /** De golpe. */
  set(view: View): void
  /** Vuela y avisa casi al llegar. Devuelve cuánto tarda: 0 con movimiento reducido. */
  fly(to: View, arrive?: () => void): number
  stop(): void
}

export function mapCamera({
  map,
  world,
  media,
  onMove,
  onResize,
}: {
  map: HTMLElement
  /** El dibujo entero: su sitio en reposo lo pone el CSS. */
  world: HTMLElement
  /** El dominio de las teselas; vacío, solo el dibujo entero. */
  media: string
  /** Cada vez que se mueve: los píxeles por unidad del mapa. */
  onMove: (scale: number) => void
  /** Al cambiar de tamaño, dónde tiene que quedarse. */
  onResize: () => View
}): MapCamera {
  let box: Size = { width: 0, height: 0 }
  let rest = { left: 0, top: 0, width: 1 }
  let view: View = [WORLD.width / 2, WORLD.height / 2, WORLD.width]
  let frame = 0
  let settle: ReturnType<typeof setTimeout> | undefined
  let pending: (() => void) | undefined

  const measure = () => {
    box = { width: map.clientWidth, height: map.clientHeight }
    rest = { left: world.offsetLeft, top: world.offsetTop, width: world.offsetWidth || 1 }
  }
  const whole = (): View => {
    const width = (box.width * WORLD.width) / rest.width
    return [WORLD.width / 2, WORLD.height / 2, width]
  }

  /** Las teselas que se ven, encima del dibujo entero, que sigue debajo mientras llegan. */
  const sharpen = () => {
    if (!media || view[2] > whole()[2] * 0.8) return
    const width = view[2]
    const height = (width * box.height) / box.width
    const level = levelFor(WORLD, (box.width / width) * Math.min(2, devicePixelRatio))
    const seen = { x: view[0] - width / 2, y: view[1] - height / 2, width, height }
    for (const tile of tilesIn(WORLD, level, seen)) {
      if (world.querySelector(`[data-tile="${tile.file}"]`)) continue
      const img = new Image()
      img.className = 'wm-tile'
      img.dataset.tile = tile.file
      img.alt = ''
      const percent = (value: number, of: number) => `${(value / of) * 100}%`
      img.style.setProperty('--tx', percent(tile.x, WORLD.width))
      img.style.setProperty('--ty', percent(tile.y, WORLD.height))
      img.style.setProperty('--tw', percent(tile.width, WORLD.width))
      img.style.setProperty('--th', percent(tile.height, WORLD.height))
      img.style.setProperty('--tz', String(9 - level))
      img.onload = () => img.toggleAttribute('data-on', true)
      img.src = `${media}/${tile.file}`
      world.append(img)
    }
  }

  const apply = (next: View) => {
    view = next
    const scale = box.width / next[2]
    const zoom = scale / (rest.width / WORLD.width)
    const [x, y] = place(next, box, [0, 0])
    world.style.transform = `translate(${x - rest.left}px, ${y - rest.top}px) scale(${zoom})`
    onMove(scale)
  }
  const rested = () => {
    clearTimeout(settle)
    settle = setTimeout(sharpen, SETTLE_MS)
  }
  const set = (next: View) => {
    cancelAnimationFrame(frame)
    pending = undefined
    apply(next)
    rested()
  }

  const fly = (to: View, arrive?: () => void) => {
    cancelAnimationFrame(frame)
    clearTimeout(settle)
    const trip = flight(view, to)
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || trip.length === 0) {
      set(to)
      arrive?.()
      return 0
    }
    const length = flightMs(trip.length)
    pending = arrive
    let start = 0
    const step = (now: number) => {
      start ||= now
      const part = Math.min(1, (now - start) / length)
      apply(part === 1 ? to : trip.at(glide(part)))
      if (part >= ARRIVED && pending) {
        const land = pending
        pending = undefined
        land()
      }
      if (part < 1) frame = requestAnimationFrame(step)
      else rested()
    }
    frame = requestAnimationFrame(step)
    return length
  }

  measure()
  let size = `${box.width}x${box.height}`
  const watch = new ResizeObserver(() => {
    measure()
    const now = `${box.width}x${box.height}`
    if (now === size) return
    size = now
    // Lo que esperaba al final del vuelo se pinta ya: la cámara salta a su sitio.
    const land = pending
    set(onResize())
    land?.()
  })
  watch.observe(map)

  return {
    get view() {
      return view
    },
    get box() {
      return box
    },
    whole,
    point: (at) => place(view, box, at),
    set,
    fly,
    stop() {
      cancelAnimationFrame(frame)
      clearTimeout(settle)
      watch.disconnect()
    },
  }
}
