// La vista del mapamundi: qué parte de su imagen se ve y a qué tamaño. Cuentas puras; quien pinta
// y escucha al ratón es world-map.ts.
import { CELL, cellAt, cellCenter, WORLD } from '@/lib/games/geometry'
import type { Cell } from '@/lib/games/rules'

export type Size = { width: number; height: number }
export type Point = { left: number; top: number }
/** Dónde cae la esquina de la imagen y cuánto mide cada uno de sus píxeles. */
export type View = Point & { scale: number }

export const MAX_SCALE = 1.6

const minScale = (box: Size) => Math.min(box.width / WORLD.width, box.height / WORLD.height)

/** Si la imagen es más pequeña que el hueco, va centrada; si no, lo llena siempre. */
const inside = (offset: number, image: number, space: number) =>
  image <= space ? (space - image) / 2 : Math.min(0, Math.max(space - image, offset))

export function clampView({ left, top, scale }: View, box: Size): View {
  const fit = Math.min(MAX_SCALE, Math.max(minScale(box), scale))
  return {
    scale: fit,
    left: inside(left, WORLD.width * fit, box.width),
    top: inside(top, WORLD.height * fit, box.height),
  }
}

export const fitView = (box: Size): View => clampView({ left: 0, top: 0, scale: 0 }, box)

export const pan = (view: View, by: Point, box: Size): View =>
  clampView({ ...view, left: view.left + by.left, top: view.top + by.top }, box)

/** Acerca o aleja `factor` veces sin mover lo que hay en `at`. */
export function zoom(view: View, factor: number, at: Point, box: Size): View {
  const scale = Math.min(MAX_SCALE, Math.max(minScale(box), view.scale * factor))
  const ratio = scale / view.scale
  return clampView(
    {
      scale,
      left: at.left - (at.left - view.left) * ratio,
      top: at.top - (at.top - view.top) * ratio,
    },
    box,
  )
}

/** Dónde se ve el centro de una casilla. */
export function onScreen(cell: Cell, view: View): Point {
  const { left, top } = cellCenter(cell)
  return { left: left * view.scale + view.left, top: top * view.scale + view.top }
}

export const cellUnder = ({ left, top }: Point, view: View): Cell =>
  cellAt((left - view.left) / view.scale, (top - view.top) / view.scale)

/** El hueco que se deja alrededor de la marca y del mapa al enseñar el resultado. */
const MARGIN = 65
/** Lo que se acerca como mucho al enseñarlo: de más cerca no se sabe en qué parte del mundo está. */
const RESULT_SCALE = 0.55

/** La vista que enseña dos casillas a la vez. */
export function between(a: Cell, b: Cell, box: Size): View {
  const [from, to] = [cellCenter(a), cellCenter(b)]
  const scale = Math.max(
    minScale(box),
    Math.min(
      RESULT_SCALE,
      (box.width - MARGIN * 2) / Math.max(1, Math.abs(from.left - to.left)),
      (box.height - MARGIN * 2) / Math.max(1, Math.abs(from.top - to.top)),
    ),
  )
  return clampView(
    {
      scale,
      left: box.width / 2 - ((from.left + to.left) / 2) * scale,
      top: box.height / 2 - ((from.top + to.top) / 2) * scale,
    },
    box,
  )
}

/** Entre estos dos anchos de casilla aparecen las líneas de una en una: antes taparían el dibujo. */
const FINE_FROM = 6
const FINE_FULL = 14

const every = (offset: number, step: number, space: number) => {
  const lines: number[] = []
  for (let at = Math.ceil(-offset / step); offset + at * step <= space; at += 1) {
    lines.push(offset + at * step)
  }
  return lines
}

/**
 * La cuadrícula: una casilla por mapa. `fine`, de 0 a 1, es cuánto se ven las líneas de cada mapa;
 * las de cada diez se ven siempre.
 */
export function gridLines(view: View, box: Size) {
  const cell = { width: CELL.width * view.scale, height: CELL.height * view.scale }
  const origin = {
    left: CELL.originX * view.scale + view.left,
    top: CELL.originY * view.scale + view.top,
  }
  const fine = Math.min(1, Math.max(0, (cell.width - FINE_FROM) / (FINE_FULL - FINE_FROM)))
  return {
    cell,
    fine,
    lines: (step: 1 | 10) =>
      step === 1 && fine === 0
        ? { x: [], y: [] }
        : {
            x: every(origin.left, cell.width * step, box.width),
            y: every(origin.top, cell.height * step, box.height),
          },
  }
}
