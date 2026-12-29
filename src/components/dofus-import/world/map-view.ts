// Lo que enseña el mapamundi con lo leído hasta ahora: cuánta luz tiene cada zona, qué marcas caben
// y a cuál vuela cada captura. Sin DOM: lo prueba tests/unit/dofus-import-map.test.ts.
import type { Catalog } from '@/lib/dofus-import/catalog'
import type { CaptureRead } from '@/lib/dofus-import/read'

import type { ResultView } from '../result-view'
import { WORLD, ZONES, zoneOf, type Zone } from './zones'

export interface ZoneState {
  zone: Zone
  /** Las que se van a marcar. */
  have: number
  /** Las terminadas que dice el juego o, si aún no se sabe, las que ya se leyeron. */
  total: number
  /** Están todas las que el juego da por terminadas. */
  complete: boolean
}

/** Las zonas de las que ya se sabe algo. */
export function zoneStates({ groups, gaps }: Pick<ResultView, 'groups' | 'gaps'>): ZoneState[] {
  const seen = new Map(
    gaps.map(({ category, total }) => [category, { have: 0, total, known: true }]),
  )
  for (const { category, marked, lines, total } of groups)
    seen.set(category, {
      have: marked,
      total: Math.max(total ?? 0, lines.length),
      known: total !== undefined,
    })
  return ZONES.flatMap((zone) => {
    const parts = zone.groups.flatMap((group) => seen.get(group) ?? [])
    if (parts.length === 0) return []
    const have = parts.reduce((sum, part) => sum + part.have, 0)
    const total = parts.reduce((sum, part) => sum + part.total, 0)
    return [{ zone, have, total, complete: have >= total && parts.every(({ known }) => known) }]
  })
}

/** De 0, a oscuras, a 1. La que está a medias se ve, y se nota que le falta. */
export const lightOf = ({ have, total }: ZoneState): number =>
  have === 0 ? 0 : have >= total ? 1 : 0.3 + 0.45 * (have / total)

/** La zona de una captura: la de la mayoría de sus misiones. Una de grupos cerrados no tiene. */
export function zoneOfRead(read: CaptureRead | undefined, catalog: Catalog): Zone | null {
  if (!read || read.kind === 'unknown') return null
  const quests =
    read.kind === 'quests'
      ? read.rows.map(({ id }) => id)
      : read.rows.flatMap(({ id, done }) => (done ? catalog.achievement.get(id)?.quests : []))
  const votes = new Map<Zone, number>()
  for (const id of quests) {
    const quest = id == null ? undefined : catalog.quest.get(id)
    const zone = quest && zoneOf(quest.category)
    if (zone) votes.set(zone, (votes.get(zone) ?? 0) + 1)
  }
  return [...votes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
}

/** Cuánto se acerca la cámara a una zona: más a las pequeñas. */
export const closeUp = ({ box: [left, top, right, bottom] }: Zone): number =>
  Math.min(2.1, Math.max(1.25, 330 / Math.max(right - left, bottom - top)))

export interface MapSize {
  width: number
  height: number
  /** Lo que se come el borde inclinado, arriba a la izquierda. */
  slant: number
  /** Lo que el mapa se corre a la derecha por él. */
  shift: number
}
export interface Mark extends ZoneState {
  /** En tantos por ciento del mapa. */
  left: number
  top: number
}

const RATIO = WORLD.width / WORLD.height
/** Lo que se toca con el dedo mide 44px como poco. */
const TOUCH = 44
const between = (low: number, value: number, high: number) => Math.max(low, Math.min(value, high))

/** El ancho del mapa dentro de su hueco: el mismo cálculo que dofus-import.css (`--w`). */
export const worldWidth = ({ width, height, shift }: MapSize): number =>
  Math.max(width - shift, Math.min(height * RATIO, width * 1.4))

/**
 * Dónde queda el mapa en su hueco cuando la cámara mira a una zona, o entero sin ella: el mismo
 * cálculo que hace dofus-import.css para moverlo. Nunca enseña lo que hay más allá del borde.
 */
export function cameraAt(size: MapSize, zone: Zone | null) {
  const { width, height, shift } = size
  const zoom = zone ? closeUp(zone) : 1
  const w = worldWidth(size) * zoom
  const h = w / RATIO
  const x = zone ? zone.x / WORLD.width : 0.5
  const y = zone ? zone.y / WORLD.height : 0.5
  return {
    zoom,
    width: w,
    height: h,
    left: between(Math.min(0, width - w), (width + shift) / 2 - w * x, Math.max(shift, width - w)),
    top: between(Math.min(0, height - h), height / 2 - h * y, Math.max(0, height - h)),
  }
}

/** Lo que va del centro del hueco a una zona con la cámara puesta en ella: ahí cae su captura. */
export function landing(size: MapSize, zone: Zone | null): { x: number; y: number } {
  if (!zone || size.width === 0) return { x: 0, y: 0 }
  const at = cameraAt(size, zone)
  return {
    x: Math.round(at.left + (zone.x / WORLD.width) * at.width - size.width / 2),
    y: Math.round(at.top + (zone.y / WORLD.height) * at.height - size.height / 2),
  }
}

/**
 * Las marcas que caben. Dos nunca se pisan: gana la zona con más misiones, y la otra sigue en la
 * lista de debajo. Las del borde se corren lo justo para leerse enteras. `named`: con su nombre, que
 * en el móvil no cabe.
 */
export function placeMarks(states: readonly ZoneState[], size: MapSize, named: boolean): Mark[] {
  const { width, height, slant } = size
  if (width === 0 || height === 0) return []
  const { left, top, width: w, height: h } = cameraAt(size, null)
  const placed: { x: number; y: number; w: number }[] = []
  return [...states]
    .sort((a, b) => b.total - a.total)
    .flatMap((state) => {
      const { zone } = state
      const wide = Math.max(TOUCH, named ? zone.name.length * 7.4 + 30 : 60)
      const y = between(TOUCH / 2 - top, (zone.y / WORLD.width) * w, height - top - TOUCH / 2)
      const edge = slant * (1 - (y + top) / height) + 4
      const x = between(
        wide / 2 + edge - left,
        (zone.x / WORLD.width) * w,
        width - left - wide / 2 - 4,
      )
      if (
        placed.some((one) => Math.abs(one.x - x) < (one.w + wide) / 2 && Math.abs(one.y - y) < 46)
      )
        return []
      placed.push({ x, y, w: wide })
      return [{ ...state, left: (x / w) * 100, top: (y / h) * 100 }]
    })
}
