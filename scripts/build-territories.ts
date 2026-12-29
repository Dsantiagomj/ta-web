// Genera src/lib/achievements/territories.json: el contorno de cada zona de /metalogros en el
// mapamundi y el nombre de sus subzonas, con las siluetas que da DofusDB (/subareas). Una vez, y de
// nuevo si el juego cambia el mapa: node scripts/build-territories.ts, y Prettier después.
import { writeFileSync } from 'node:fs'

import { ZONE_VIEWS } from '../src/lib/achievements/zone-places.ts'
import { worldById } from '../src/lib/guides/worlds.ts'

interface SubArea {
  id: number
  areaId: number
  name: { es: string }
  /** El trazo en posiciones del mapa: x, y, x, y…; un 11000 de más empieza otro anillo. */
  shape?: number[]
  customWorldMapId: number
  displayOnWorldMap: boolean
}
type Point = [number, number]
type Ring = Point[]

const { origin, cell } = worldById(1)!
const toMap = ([x, y]: Point): Point => [origin.x + x * cell.width, origin.y + y * cell.height]

async function readSubAreas(): Promise<Map<number, SubArea>> {
  const found = new Map<number, SubArea>()
  for (let total = 1; found.size < total;) {
    const url = `https://api.dofusdb.fr/subareas?$limit=50&$skip=${found.size}`
    const response = await fetch(url, { signal: AbortSignal.timeout(30_000) })
    if (!response.ok) throw new Error(`DofusDB no responde: ${response.status}`)
    const page = (await response.json()) as { total: number; data: SubArea[] }
    total = page.total
    for (const subArea of page.data) found.set(subArea.id, subArea)
  }
  return found
}

const subAreas = await readSubAreas()
const outside = ({ shape, customWorldMapId }: SubArea) => !!shape?.length && customWorldMapId <= 0
/** Las subzonas de unas áreas que se ven en el mapamundi. */
const inAreas = (...areas: number[]) =>
  [...subAreas.values()]
    .filter((it) => areas.includes(it.areaId) && it.displayOnWorldMap && outside(it))
    .map(({ id }) => id)

const CAMP = [8, 276, 277]
const FOREST_EDGE = 22
const apart = new Set([...CAMP, FOREST_EDGE])

/** Las subzonas de cada zona de Torre. */
const TERRITORIES: Record<string, number[]> = {
  animatopia: inAreas(62),
  'archipielago-de-las-escamas': [
    ...new Set([
      ...[905, 906, 907],
      ...[...subAreas.values()].filter((it) => it.areaId === 69 && outside(it)).map((it) => it.id),
    ]),
  ],
  'archipielago-de-valonia': inAreas(93),
  'archipielago-de-vulkania': inAreas(50),
  'archipielago-wabbit': inAreas(1),
  astrub: inAreas(18),
  'atolon-de-los-poseidos': inAreas(86),
  'bonta-y-brakmar': inAreas(7, 11),
  'bosque-malefico': [...inAreas(92), FOREST_EDGE],
  'campamento-bworks-y-goblins': CAMP,
  cania: inAreas(8),
  'isla-de-frigost': inAreas(48, 49),
  'isla-de-moon': inAreas(2),
  'isla-de-nawidad': inAreas(42),
  'isla-de-otomai': inAreas(46),
  'isla-de-pandala': inAreas(78, 79),
  'montana-de-los-koalaks': inAreas(28),
  picahari: inAreas(61),
  'reino-de-amakna': inAreas(0, 6).filter((id) => !apart.has(id)),
  sidimote: inAreas(12),
  sufokia: inAreas(5),
}

function ringsOf(id: number): Ring[] {
  const rings: Ring[] = []
  const shape = subAreas.get(id)?.shape ?? []
  for (let i = 0; i + 1 < shape.length; i += 2) {
    const starts = shape[i]! > 2000
    if (starts) rings.push([])
    const lift = starts ? 11_000 : 0
    rings.at(-1)?.push([shape[i]! - lift, shape[i + 1]! - lift])
  }
  return rings
}

function inside(rings: Ring[], x: number, y: number): boolean {
  let on = false
  for (const ring of rings)
    ring.forEach(([ax, ay], i) => {
      const [bx, by] = ring.at(i - 1)!
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) on = !on
    })
  return on
}

/** Celdas por posición del mapa. */
const STEP = 4
/** Lo que se redondea cada esquina: el escalón del juego, sin aristas. */
const ROUND = 22

/**
 * El contorno de unas subzonas juntas, sin sus fronteras: se marcan en una rejilla y se sigue el
 * borde. `least` es lo que mide el islote más pequeño que se dibuja; los agujeros no se dibujan.
 */
function outline(ids: number[], least: number) {
  const shapes = ids.map(ringsOf)
  const points = shapes.flat(2)
  const xs = points.map(([x]) => x)
  const ys = points.map(([, y]) => y)
  const [x0, y0] = [Math.min(...xs) - 1, Math.min(...ys) - 1]
  const columns = (Math.max(...xs) + 1 - x0) * STEP
  const rows = (Math.max(...ys) + 1 - y0) * STEP
  const grid = Array.from({ length: rows }, (_, row) =>
    Array.from({ length: columns }, (_, column) =>
      shapes.some((rings) => inside(rings, x0 + (column + 0.5) / STEP, y0 + (row + 0.5) / STEP)),
    ),
  )
  const on = (column: number, row: number) => grid[row]?.[column] ?? false

  // Los lados entre dentro y fuera, encadenados con el dentro a la derecha.
  const next = new Map<string, Point[]>()
  const side = (from: Point, to: Point) => next.set(`${from}`, [...(next.get(`${from}`) ?? []), to])
  let [sumX, sumY, count] = [0, 0, 0]
  for (let row = 0; row < rows; row += 1)
    for (let column = 0; column < columns; column += 1) {
      if (!on(column, row)) continue
      ;[sumX, sumY, count] = [sumX + column, sumY + row, count + 1]
      if (!on(column, row - 1)) side([column, row], [column + 1, row])
      if (!on(column + 1, row)) side([column + 1, row], [column + 1, row + 1])
      if (!on(column, row + 1)) side([column + 1, row + 1], [column, row + 1])
      if (!on(column - 1, row)) side([column, row + 1], [column, row])
    }
  const loops: Ring[] = []
  while (next.size) {
    let at = next.keys().next().value!
    const loop: Ring = []
    for (let sides = next.get(at); sides; sides = next.get(at)) {
      const to = sides.pop()!
      if (!sides.length) next.delete(at)
      loop.push(to)
      at = `${to}`
    }
    loops.push(loop)
  }

  let path = ''
  const drawn: Point[] = []
  for (const loop of loops) {
    const corners = loop.filter((point, i) => {
      const [before, after] = [loop.at(i - 1)!, loop[(i + 1) % loop.length]!]
      return (before[0] === point[0]) !== (point[0] === after[0])
    })
    const area =
      corners.reduce((sum, [x, y], i) => {
        const [nx, ny] = corners[(i + 1) % corners.length]!
        return sum + x * ny - y * nx
      }, 0) /
      2 /
      STEP ** 2
    if (corners.length < 4 || area < least) continue
    const onMap = corners.map(([x, y]) => toMap([x0 + x / STEP, y0 + y / STEP]))
    onMap.forEach((corner, i) => {
      const towards = (to: Point): Point => {
        const far = Math.hypot(to[0] - corner[0], to[1] - corner[1])
        const part = Math.min(ROUND, far / 2) / far
        return [
          Math.round(corner[0] + (to[0] - corner[0]) * part),
          Math.round(corner[1] + (to[1] - corner[1]) * part),
        ]
      }
      const [from, to] = [towards(onMap.at(i - 1)!), towards(onMap[(i + 1) % onMap.length]!)]
      const tip: Point = [Math.round(corner[0]), Math.round(corner[1])]
      path += `${i ? 'L' : 'M'}${from}Q${tip} ${to}`
      drawn.push(from, tip, to)
    })
    path += 'Z'
  }
  const [center, left, right] = [
    toMap([x0 + (sumX / count + 0.5) / STEP, y0 + (sumY / count + 0.5) / STEP]),
    Math.min(...drawn.map(([x]) => x)),
    Math.max(...drawn.map(([x]) => x)),
  ]
  return { path, center: center.map(Math.round) as Point, width: right - left }
}

const territories = Object.fromEntries(
  Object.entries(TERRITORIES).map(([anchor, ids]) => {
    if (!ids.length || !(anchor in ZONE_VIEWS)) throw new Error(`Falta algo de ${anchor}.`)
    const names = ids.map((id) => {
      const { center, width } = outline([id], 0.1)
      return [subAreas.get(id)!.name.es, ...center, width]
    })
    return [anchor, { path: outline(ids, 3).path, names }]
  }),
)
writeFileSync(
  new URL('../src/lib/achievements/territories.json', import.meta.url),
  `${JSON.stringify(territories)}\n`,
)
console.log(`${Object.keys(territories).length} zonas.`)
