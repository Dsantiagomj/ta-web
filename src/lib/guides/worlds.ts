// Los mapas del mundo del juego: cómo se llaman, cuánto miden y dónde cae cada posición. Los datos
// son los de DofusDB (/worlds). Sus dibujos, partidos en teselas, los prepara y los sube
// scripts/build-world-tiles.ts; la web solo sabe cómo se llama cada una.
import type { Coordinates } from './coordinates'

/** Un rectángulo del dibujo de un mundo, en sus píxeles. */
export interface Box {
  x: number
  y: number
  width: number
  height: number
}

export interface World {
  id: number
  name: string
  width: number
  height: number
  /** Dónde cae la esquina de la [0,0] y lo que mide una posición. */
  origin: Coordinates
  cell: { width: number; height: number }
}

/** Nombre, ancho, alto, origen (x, y) y tamaño de una posición (ancho, alto). */
type WorldRow = [string, number, number, number, number, number, number]

const ROWS: Record<number, WorldRow> = {
  1: ['Mundo de los Doce', 10000, 9664, 6480, 4944, 69.5, 49.7],
  2: ['Incarnam', 4750, 3904, 1800, 1940, 380, 260],
  3: ['Subterráneos de Astrub', 2980, 3558, 362, 3383, 222, 158],
  4: ['Laberinto del Minotauroro', 2463, 1820, 9130, 2980, 210, 150],
  5: ['Laberinto del Dragocerdo', 3200, 2000, 900, -4330, 211, 150],
  6: ['Biblioteca del Maestro Cuerbok', 2100, 2100, 3770, 9900, 210, 150],
  7: ['Cavernas de los gélifux', 1800, 1400, 17214, 11845, 210, 150],
  8: ['Canales mefíticos', 2840, 2162, 9860, 11200, 260, 184],
  9: ['Entrañas de Brakmar', 2840, 2162, 7454, -5652, 257, 182],
  10: ['Pueblo de la canopea', 3559, 2804, 12855, -1225, 209, 150],
  11: ['Duty free', 2120, 1530, 0, 0, 207, 148],
  12: ['Castillo de Kontatrás', 3274, 2498, 7240, 6440, 91, 65],
  13: ['Anutropía', 4089, 2589, 2678, 1925, 204, 147],
  14: ['Sramvil', 4750, 3904, 1050, 1440, 204, 147],
  15: ['Xelorium', 4171, 3576, 1248, 1543, 204, 147],
  16: ['Zurcalia', 5069, 5584, 3200, 4200, 203, 146],
  17: ['Profundidades de Sufokia', 3333, 1719, -1810, -2950, 150, 122],
  18: ['Pirámide maldita', 3529, 2357, -3000, 17820, 415, 225],
  19: ['Mapamundis', 2500, 1904, 0, 0, 91.5, 65.5],
  20: ['Restos silenciosos', 3333, 1719, 8385, 10700, 150, 122],
  21: ['Isla de Pazcuak', 3560, 2802, 2268, 2565, 286, 205],
  22: ['Cocuzko', 2016, 1719, 14604, 2635, 164, 114],
  24: ['Heridas de Guerra', 2840, 2170, 790, 1165, 289, 195],
  25: ['Reino de Corrupción', 2840, 2162, 775, 718, 260, 182],
  26: ['Desierto de Miseria', 2840, 2170, 770, 717, 258, 185],
  27: ['Galera de Servidumbre', 2840, 2162, 775, 1266, 257, 183],
  28: ['Wukin y wukang', 4000, 2900, 1960, 1390, 352, 251.7],
  29: ['Zurcarák City', 1800, 1400, 422, 880, 210, 150],
  30: ['Pesadilla', 2840, 2162, 773, 532, 257, 183],
  31: ['Galerías de Ereboria', 2840, 2881, -6953, 13663, 257.5, 185],
  32: ['Caverna de los fongos', 2840, 2162, 4432, -5250, 279, 199],
  33: ['Base abisal', 2649, 5396, -5028, -1932, 280, 198],
  34: ['Osavora', 6350, 5898, 1284, 1532, 148, 106],
  35: ['Dimensión obscura', 3461, 4096, 320, 185, 508, 369],
  36: ['Santuario de los Dragohuevos', 1842, 1585, 1568, -2665, 183, 130],
  37: ['Sima del Gigalodón', 5013, 4832, -2, 83, 355, 257],
  38: ['Pueblo de los salteadorillos', 4085, 2861, 9908, 9402, 510, 366],
  39: ['Dominios de Draconiros', 2482, 1516, 962, 760, 650, 480],
  40: ['Santuario de los Jardines Eternos', 7226, 5023, -2537, -1155, 355, 258],
  41: ['Templo Celeste', 3763, 2263, -395, -555, 910, 660],
  42: ['La Fuente', 3274, 2126, 1550, 1450, 92, 65],
  43: ['Profundidades Turquesas', 2659, 3149, 1055, 350, 404, 287],
}

export const WORLD_IDS = Object.keys(ROWS).map(Number)

/** Un mundo por su ID, o undefined si el juego sacó uno que la web no tiene dibujado. */
export function worldById(id: number): World | undefined {
  const row = ROWS[id]
  if (!row) return undefined
  const [name, width, height, x, y, cellWidth, cellHeight] = row
  return {
    id,
    name,
    width,
    height,
    origin: { x, y },
    cell: { width: cellWidth, height: cellHeight },
  }
}

/** Los mundos que nombra un texto; el de los Doce no hace falta nombrarlo. */
export const worldsNamedIn = (text: string): number[] =>
  WORLD_IDS.filter((id) => id !== 1 && text.includes(ROWS[id]![0]))

/** El centro de una posición en el dibujo, o undefined si se sale de él. */
export function worldPoint(world: World, { x, y }: Coordinates): Coordinates | undefined {
  const at = {
    x: world.origin.x + (x + 0.5) * world.cell.width,
    y: world.origin.y + (y + 0.5) * world.cell.height,
  }
  const inside = at.x >= 0 && at.y >= 0 && at.x <= world.width && at.y <= world.height
  return inside ? at : undefined
}

/** Lo que mide una tesela en su archivo. */
export const TILE = 500

/** La escala del nivel más nítido: el Mundo de los Doce tiene las posiciones más juntas. */
const sharpest = (world: World) => (world.id === 1 ? 0.8 : 0.5)

/** Los niveles de un mundo, del más nítido a uno que cabe en pocas teselas; cada uno, la mitad. */
export function tileLevels(world: World): number[] {
  const levels = [sharpest(world)]
  while (Math.max(world.width, world.height) * levels.at(-1)! > TILE * 2) {
    levels.push(levels.at(-1)! / 2)
  }
  return levels
}

/** El nivel que se ve nítido a esa escala; el primero, si se pide más. */
export function levelFor(world: World, scale: number): number {
  return Math.max(0, tileLevels(world).filter((at) => at >= scale).length - 1)
}

/** El archivo de una tesela en el almacenamiento. El nivel 0, solo de cerca, va en AVIF. */
export const tileFile = (world: number, level: number, column: number, row: number) =>
  `mundos/${world}/${level}/${column}-${row}.${level === 0 ? 'avif' : 'webp'}`

export interface Tile extends Box {
  file: string
}

/** Las teselas de un nivel que tocan un rectángulo del dibujo, con el sitio de cada una. */
export function tilesIn(world: World, level: number, box: Box): Tile[] {
  const size = TILE / tileLevels(world)[level]!
  const columns = Math.ceil(world.width / size)
  const rows = Math.ceil(world.height / size)
  const from = (at: number) => Math.max(0, Math.floor(at / size))
  const to = (at: number, count: number) => Math.min(count, Math.ceil(at / size))
  const tiles: Tile[] = []
  for (let row = from(box.y); row < to(box.y + box.height, rows); row += 1) {
    for (let column = from(box.x); column < to(box.x + box.width, columns); column += 1) {
      const x = column * size
      const y = row * size
      tiles.push({
        file: tileFile(world.id, level, column, row),
        x,
        y,
        width: Math.min(size, world.width - x),
        height: Math.min(size, world.height - y),
      })
    }
  }
  return tiles
}
