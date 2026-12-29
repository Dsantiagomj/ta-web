// La noche del mapamundi: un velo oscuro sobre el dibujo que se abre en las zonas con luz, en un
// solo lienzo. Quién tiene luz lo dice ./map-view.ts; aquí solo se pinta y se mueve.
import { WORLD, ZONES, type Zone } from './zones'

/** Cuánto tapa la noche: al llegar se ve el mundo; con capturas, manda lo encendido. */
export const NIGHT = { awake: 0.6, deep: 0.78, open: 0.45 } as const

const GOLD = '#ffd778'
/** Lo que tarda en llegar a dos tercios de la luz nueva. */
const EASE_MS = 260
/** El difuminado se sale de la zona por aquí. */
const PAD = 24

/** Con el movimiento reducido, todo cambia de una vez. */
export const isStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export type Lights = ReadonlyMap<number, number>
export type Fog = ReturnType<typeof createFog>

interface Lamp {
  zone: Zone
  outline: Path2D
  stamp: HTMLCanvasElement
  light: number
  target: number
}

/** La zona, con el borde difuminado. Se dibuja una vez: el desenfoque es lo que cuesta. */
function stampOf({ box: [left, top, right, bottom] }: Zone, outline: Path2D): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = right - left + PAD * 2
  canvas.height = bottom - top + PAD * 2
  const context = canvas.getContext('2d')!
  // Solo la sombra: Safari no tiene `filter` en el lienzo.
  const away = 3000
  context.translate(PAD - left - away, PAD - top)
  context.shadowOffsetX = away
  context.shadowColor = '#000'
  for (const blur of [14, 5]) {
    context.shadowBlur = blur
    context.fill(outline)
  }
  return canvas
}

/** Sin lienzo (o sin 2D) no hay noche, y el mapa se ve igual. */
export function createFog(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d')
  let lamps: Lamp[] = []
  let night: number = NIGHT.awake
  let nightTarget = night
  let outlined = true
  let frame = 0
  let timers: ReturnType<typeof setTimeout>[] = []

  const setUp = () => {
    if (!context || lamps.length > 0) return
    canvas.width = WORLD.width
    canvas.height = WORLD.height
    lamps = ZONES.map((zone) => {
      const outline = new Path2D(zone.path)
      return { zone, outline, stamp: stampOf(zone, outline), light: 0, target: 0 }
    })
  }

  function paint() {
    if (!context) return
    context.globalCompositeOperation = 'source-over'
    context.globalAlpha = 1
    context.clearRect(0, 0, WORLD.width, WORLD.height)
    context.fillStyle = `rgb(7 10 30 / ${night})`
    context.fillRect(0, 0, WORLD.width, WORLD.height)
    context.globalCompositeOperation = 'destination-out'
    for (const { zone, stamp, light } of lamps) {
      if (light < 0.01) continue
      context.globalAlpha = light
      context.drawImage(stamp, zone.box[0] - PAD, zone.box[1] - PAD)
    }
    context.globalCompositeOperation = 'source-over'
    context.lineJoin = 'round'
    context.strokeStyle = GOLD
    for (const { outline, light } of lamps) {
      const full = light > 0.97
      const alpha = Math.max(light * (full ? 1 : 0.55), outlined ? 0.4 : 0)
      if (alpha < 0.02) continue
      context.globalAlpha = alpha
      context.lineWidth = full ? 2.4 : 1.3
      context.stroke(outline)
    }
  }

  /** Lleva la noche y cada luz a su sitio; con el movimiento reducido, de una vez. */
  function run() {
    cancelAnimationFrame(frame)
    if (!context) return
    let before = performance.now()
    const step = (now: number) => {
      const part = isStill() ? 1 : Math.min(1, (now - before) / EASE_MS)
      before = now
      let moving = false
      const ease = (value: number, target: number) => {
        if (Math.abs(target - value) < 0.008 || part === 1) return target
        moving = true
        return value + (target - value) * part
      }
      night = ease(night, nightTarget)
      for (const lamp of lamps) lamp.light = ease(lamp.light, lamp.target)
      paint()
      if (moving) frame = requestAnimationFrame(step)
    }
    if (isStill()) step(before)
    else frame = requestAnimationFrame(step)
  }

  const hush = () => {
    timers.forEach(clearTimeout)
    timers = []
  }
  const later = (ms: number, work: () => void) => {
    timers.push(setTimeout(work, ms))
  }
  const aim = (id: number, light: number) => {
    for (const lamp of lamps) if (lamp.zone.id === id) lamp.target = light
    run()
  }

  return {
    /** Cada zona, a la luz que se le da; las demás, a oscuras. */
    light(lights: Lights, options: { night: number; outlined: boolean }) {
      setUp()
      hush()
      nightTarget = options.night
      outlined = options.outlined
      for (const lamp of lamps) lamp.target = lights.get(lamp.zone.id) ?? 0
      run()
    },
    /** Una luz recorre el mundo una vez, de oeste a este: es lo que va a pasar. */
    tour() {
      setUp()
      if (isStill()) return
      const west = [...ZONES].sort((a, b) => a.x + a.y / 2 - b.x - b.y / 2)
      west.forEach(({ id }, index) => {
        later(350 + index * 90, () => aim(id, 0.85))
        later(1250 + index * 90, () => aim(id, 0))
      })
    },
    /** Lo encendido se apaga y brilla otra vez, zona a zona. */
    wave(lights: Lights) {
      setUp()
      hush()
      if (isStill()) return
      for (const lamp of lamps) lamp.light = lamp.target = 0
      run()
      ;[...lights].forEach(([id, light], index) => later(120 * index, () => aim(id, light)))
    },
    stop() {
      hush()
      cancelAnimationFrame(frame)
    },
  }
}
