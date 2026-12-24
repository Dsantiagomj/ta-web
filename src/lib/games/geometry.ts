// Dónde cae cada mapa del juego en la imagen del mapamundi. Los números son los del mundo 1 de
// DofusDB (/worlds: origineX, origineY, mapWidth, mapHeight), al tamaño de nuestra imagen.
import type { Cell } from './rules'

const SCALE = 0.4

/** La imagen del mapamundi y las casillas que se pueden marcar. */
export const WORLD = { width: 4000, height: 3866, minX: -93, maxX: 50, minY: -99, maxY: 94 }

/** Una casilla en la imagen: su tamaño y la esquina de la [0,0]. */
export const CELL = {
  width: 69.5 * SCALE,
  height: 49.7 * SCALE,
  originX: 6480 * SCALE,
  originY: 4944 * SCALE,
}

export const cellCenter = ({ x, y }: Cell) => ({
  left: CELL.originX + (x + 0.5) * CELL.width,
  top: CELL.originY + (y + 0.5) * CELL.height,
})

export const cellAt = (left: number, top: number): Cell => ({
  x: Math.floor((left - CELL.originX) / CELL.width),
  y: Math.floor((top - CELL.originY) / CELL.height),
})

const between = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

export const clampCell = ({ x, y }: Cell): Cell => ({
  x: between(x, WORLD.minX, WORLD.maxX),
  y: between(y, WORLD.minY, WORLD.maxY),
})
