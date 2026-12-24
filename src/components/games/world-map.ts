// El mapamundi donde se pone la marca: se arrastra, se acerca con la rueda, con dos dedos o con sus
// botones, y encima lleva la cuadrícula, una casilla por mapa del juego. Lo pinta un canvas y no
// React: cambia con cada movimiento del ratón. Las cuentas están en view.ts.
import { clampCell, WORLD } from '@/lib/games/geometry'
import type { Cell } from '@/lib/games/rules'

import { playStrings as s } from './play-strings'
import * as view from './view'
import type { Point, View } from './view'

// Colores sobre el dibujo del mapamundi, que es el mismo en todos los temas.
const LINE = '16 32 42'
const MARK = { pin: '196 38 46', real: '28 138 70', hover: '255 255 255' }
/** Por debajo de este ancho, una casilla pintada no se distingue de la marca. */
const PAINTED_CELL = 12
const HOVERED_CELL = 5
/** Lo que se puede mover el dedo sin que deje de ser una pulsación. */
const TAP = 6
const ZOOM_MS = 220
const RESULT_MS = 520
/** El ancho de la imagen con la que se empieza; de cerca entra la grande, a su tamaño. */
const BASE_WIDTH = 1600

export type Marks = { pin: Cell | null; real: Cell | null }

const images = new Map<string, HTMLImageElement>()
function worldImage(media: string, width: number, ready: () => void) {
  const src = `${media}/mundo-${width}.webp`
  let image = images.get(src)
  if (!image) {
    image = new Image()
    image.src = src
    images.set(src, image)
  }
  if (!image.complete) image.addEventListener('load', ready, { once: true })
  return image
}

const same = (a: Cell | null, b: Cell | null) => a?.x === b?.x && a?.y === b?.y
const usable = (image: HTMLImageElement | undefined) => !!image?.complete && image.naturalWidth > 0

export class WorldMap {
  private canvas: HTMLCanvasElement
  private tip: HTMLElement
  private pinEl: HTMLElement
  private realEl: HTMLElement
  private now: View | null = null
  private hover: Cell | null = null
  private marks: Marks = { pin: null, real: null }
  private pointers = new Map<number, Point>()
  private moved = 0
  private pinch = 0
  private frame = 0
  private glideFrame = 0
  private stop = new AbortController()
  private sizes: ResizeObserver

  constructor(
    private box: HTMLElement,
    private media: string,
    private on: { pin: (cell: Cell) => void; confirm: () => void },
  ) {
    const part = <Part extends HTMLElement>(name: string) =>
      box.querySelector<Part>(`[data-${name}]`)!
    this.canvas = part('canvas')
    this.tip = part('tip')
    this.pinEl = part('pin')
    this.realEl = part('real')

    const { signal } = this.stop
    box.addEventListener('pointerdown', this.down, { signal })
    box.addEventListener('pointermove', this.move, { signal })
    box.addEventListener('pointerup', this.up, { signal })
    box.addEventListener('pointercancel', this.up, { signal })
    box.addEventListener('pointerleave', () => this.point(null), { signal })
    box.addEventListener('wheel', this.wheel, { signal, passive: false })
    box.addEventListener('keydown', this.key, { signal })
    // Con medidas desde ya: la primera tecla puede llegar antes que el observador.
    if (box.clientWidth > 0) this.now = view.fitView(this.size)
    this.sizes = new ResizeObserver(() => {
      this.now = this.now ? view.clampView(this.now, this.size) : view.fitView(this.size)
      this.paint()
    })
    this.sizes.observe(box)
  }

  destroy() {
    this.stop.abort()
    this.sizes.disconnect()
    cancelAnimationFrame(this.frame)
    cancelAnimationFrame(this.glideFrame)
  }

  /** La marca y, al responder, el mapa que era: entonces la vista enseña los dos. */
  show(marks: Marks) {
    const answered = !this.marks.real && marks.real
    this.marks = marks
    if (answered) {
      this.hover = null
      this.glide(view.between(marks.pin ?? answered, answered, this.size), RESULT_MS)
    }
    this.paint()
  }

  /** Los botones: hacia la marca si la hay; si no, hacia el centro. */
  zoomBy(factor: number) {
    if (!this.now) return
    const { pin, real } = this.marks
    const middle = { left: this.size.width / 2, top: this.size.height / 2 }
    const at = pin && !real ? view.onScreen(pin, this.now) : middle
    this.glide(view.zoom(this.now, factor, at, this.size), ZOOM_MS)
  }

  private get size() {
    return { width: this.box.clientWidth, height: this.box.clientHeight }
  }

  private get open() {
    return !this.marks.real
  }

  private at(event: MouseEvent): Point {
    const { left, top } = this.box.getBoundingClientRect()
    return { left: event.clientX - left, top: event.clientY - top }
  }

  private onButton = (event: Event) => !!(event.target as Element).closest('button')

  private down = (event: PointerEvent) => {
    if (this.onButton(event)) return
    cancelAnimationFrame(this.glideFrame)
    this.box.setPointerCapture(event.pointerId)
    this.pointers.set(event.pointerId, this.at(event))
    // Con el segundo dedo ya no es una pulsación.
    this.moved = this.pointers.size === 1 ? 0 : Infinity
    this.pinch = 0
  }

  private move = (event: PointerEvent) => {
    if (!this.now) return
    const at = this.at(event)
    const before = this.pointers.get(event.pointerId)
    if (!before) {
      if (event.pointerType === 'mouse') {
        this.point(this.onButton(event) ? null : view.cellUnder(at, this.now))
      }
      return
    }
    this.pointers.set(event.pointerId, at)
    if (this.pointers.size === 1) {
      const by = { left: at.left - before.left, top: at.top - before.top }
      this.moved += Math.hypot(by.left, by.top)
      if (this.moved <= TAP) return
      this.box.dataset.drag = ''
      this.now = view.pan(this.now, by, this.size)
    } else {
      const [a, b] = [...this.pointers.values()] as [Point, Point]
      const apart = Math.hypot(a.left - b.left, a.top - b.top)
      const middle = { left: (a.left + b.left) / 2, top: (a.top + b.top) / 2 }
      if (this.pinch) this.now = view.zoom(this.now, apart / this.pinch, middle, this.size)
      this.pinch = apart
    }
    this.paint()
  }

  private up = (event: PointerEvent) => {
    if (!this.pointers.delete(event.pointerId)) return
    delete this.box.dataset.drag
    if (event.type !== 'pointerup' || this.moved > TAP || !this.open || !this.now) return
    this.on.pin(clampCell(view.cellUnder(this.at(event), this.now)))
  }

  private wheel = (event: WheelEvent) => {
    event.preventDefault()
    if (!this.now) return
    cancelAnimationFrame(this.glideFrame)
    // El gesto de pellizcar del trackpad llega como rueda con Ctrl y con pasos más cortos.
    const factor = Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.0018))
    this.now = view.zoom(this.now, factor, this.at(event), this.size)
    this.paint()
  }

  private key = (event: KeyboardEvent) => {
    if (!this.open || !this.now || event.target !== this.box) return
    const { pin } = this.marks
    if (event.key === 'Enter' && pin) {
      event.preventDefault()
      return this.on.confirm()
    }
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[
      event.key
    ]
    if (!by) return
    event.preventDefault()
    const step = event.shiftKey ? 10 : 1
    // La primera flecha pone la marca en el centro de lo que se ve.
    const middle = { left: this.size.width / 2, top: this.size.height / 2 }
    const next = clampCell(
      pin
        ? { x: pin.x + by[0]! * step, y: pin.y + by[1]! * step }
        : view.cellUnder(middle, this.now),
    )
    const at = view.onScreen(next, this.now)
    const edge = 30
    if (
      at.left < edge ||
      at.top < edge ||
      at.left > this.size.width - edge ||
      at.top > this.size.height - edge
    ) {
      const by = { left: middle.left - at.left, top: middle.top - at.top }
      this.now = view.pan(this.now, by, this.size)
    }
    this.on.pin(next)
  }

  private point(cell: Cell | null) {
    if (same(cell, this.hover)) return
    this.hover = cell
    this.paint()
  }

  private glide(to: View, ms: number) {
    cancelAnimationFrame(this.glideFrame)
    const from = this.now
    if (!from || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.now = to
      return this.paint()
    }
    const began = performance.now()
    const step = (now: number) => {
      const part = Math.min(1, Math.max(0, (now - began) / ms))
      const eased = 1 - (1 - part) ** 3
      const scale = from.scale * (to.scale / from.scale) ** eased
      // Mientras cambia el tamaño, la posición va con él: así el punto fijo no se mueve.
      const along = to.scale === from.scale ? eased : (scale - from.scale) / (to.scale - from.scale)
      this.now = {
        scale,
        left: from.left + (to.left - from.left) * along,
        top: from.top + (to.top - from.top) * along,
      }
      this.paint()
      if (part < 1) this.glideFrame = requestAnimationFrame(step)
    }
    this.glideFrame = requestAnimationFrame(step)
  }

  /** Una vez por fotograma, por mucho que se mueva el ratón. */
  private paint = () => {
    cancelAnimationFrame(this.frame)
    this.frame = requestAnimationFrame(() => {
      if (this.now) this.draw(this.now)
    })
  }

  private draw(now: View) {
    const { width, height } = this.size
    const density = Math.min(2, devicePixelRatio || 1)
    const [wide, high] = [Math.round(width * density), Math.round(height * density)]
    if (this.canvas.width !== wide || this.canvas.height !== high) {
      this.canvas.width = wide
      this.canvas.height = high
    }
    const pen = this.canvas.getContext('2d')
    if (!pen) return
    pen.setTransform(density, 0, 0, density, 0, 0)
    pen.clearRect(0, 0, width, height)

    // La imagen: la grande solo cuando la pequeña ya se vería borrosa.
    const base = worldImage(this.media, BASE_WIDTH, this.paint)
    const near = WORLD.width * now.scale * density > BASE_WIDTH * 1.15
    const large = near ? worldImage(this.media, WORLD.width, this.paint) : undefined
    const image = large && usable(large) ? large : base
    if (usable(image)) {
      pen.drawImage(image, now.left, now.top, WORLD.width * now.scale, WORLD.height * now.scale)
    }

    const grid = view.gridLines(now, this.size)
    const rule = (step: 1 | 10, alpha: number) => {
      const { x, y } = grid.lines(step)
      pen.beginPath()
      pen.strokeStyle = `rgb(${LINE} / ${alpha})`
      pen.lineWidth = 1
      for (const left of x) {
        pen.moveTo(Math.round(left) + 0.5, 0)
        pen.lineTo(Math.round(left) + 0.5, height)
      }
      for (const top of y) {
        pen.moveTo(0, Math.round(top) + 0.5)
        pen.lineTo(width, Math.round(top) + 0.5)
      }
      pen.stroke()
    }
    if (grid.fine > 0) rule(1, 0.34 * grid.fine)
    rule(10, 0.5)

    const { pin, real } = this.marks
    const fill = (cell: Cell, color: string, alpha: number) => {
      const { left, top } = view.onScreen(cell, now)
      const x = Math.round(left - grid.cell.width / 2) + 0.5
      const y = Math.round(top - grid.cell.height / 2) + 0.5
      pen.fillStyle = `rgb(${color} / ${alpha})`
      pen.fillRect(x, y, grid.cell.width, grid.cell.height)
      pen.strokeStyle = `rgb(${color})`
      pen.lineWidth = 2
      pen.strokeRect(x, y, grid.cell.width, grid.cell.height)
    }
    if (this.hover && this.open && grid.cell.width > HOVERED_CELL) {
      fill(this.hover, MARK.hover, 0.4)
    }
    if (pin && grid.cell.width > PAINTED_CELL) fill(pin, MARK.pin, 0.3)
    if (real && grid.cell.width > PAINTED_CELL) fill(real, MARK.real, 0.35)
    if (pin && real) {
      const [from, to] = [view.onScreen(pin, now), view.onScreen(real, now)]
      pen.beginPath()
      pen.strokeStyle = `rgb(${LINE})`
      pen.lineWidth = 3
      pen.lineCap = 'round'
      pen.setLineDash([2, 7])
      pen.moveTo(from.left, from.top)
      pen.lineTo(to.left, to.top)
      pen.stroke()
      pen.setLineDash([])
    }

    this.put(this.pinEl, pin, now)
    this.put(this.realEl, real, now)
    const tip = this.open && !same(this.hover, pin) ? this.hover : null
    this.put(this.tip, tip, now, -grid.cell.height / 2 - 6)
  }

  private put(el: HTMLElement, cell: Cell | null, now: View, rise = 0) {
    el.hidden = !cell
    if (!cell) return
    const { left, top } = view.onScreen(cell, now)
    el.style.setProperty('--left', `${left}px`)
    el.style.setProperty('--top', `${top + rise}px`)
    el.querySelector('b')!.textContent = s.cell(cell)
  }
}
