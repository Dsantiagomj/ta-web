// Lo que pinta el panel de la ruta (components/game/QuestRoute.tsx) a partir de sus paradas: las
// cámaras, el mapa entero y el CSS que mueve todo con el desplazamiento. Código puro.
//
// Una cámara por cada visita a un mundo; la siguiente se abre encima, como un portal. Cada viaje
// entre dos paradas es una animación que va detrás de la anterior, atada al paso de la guía que
// lleva a ella (animation-timeline): deja la cámara en su sitio y no hace falta JavaScript.
import type { Coordinates } from './coordinates'
import { MAIN_WORLD, type RouteStop } from './route'
import { stepAnchor } from './step-nav'
import { levelFor, tilesIn, worldById, worldPoint, type Box, type Tile, type World } from './worlds'

/** Una parada con su punto en el dibujo de su mundo. */
export interface PlacedStop extends RouteStop {
  anchor: string
  at: Coordinates
}

export interface RoutePin {
  anchor: string
  at: Coordinates
  /** «Pueblo de Pandala [20,-27]» sale de aquí. */
  stop: RouteStop
}

export interface RouteCamera {
  /** El id del elemento, el que nombra el CSS. */
  id: string
  world: World
  /** La ruta empieza en ella; las demás se abren como un portal. */
  first: boolean
  /** La parada que la abre: el portal sigue su línea de tiempo. */
  opens: PlacedStop
  /** El dibujo entero de lejos, para el viaje, y de cerca, alrededor de cada parada. */
  far: Tile[]
  near: Tile[]
  thread: string
  pins: RoutePin[]
}

export interface RouteLabel {
  text: string
  at: Coordinates
  /** Hacia dónde crece el nombre, para no salirse del mapa. */
  side: 'start' | 'middle' | 'end'
  above: boolean
}

export interface RouteMap {
  world: World
  box: Box
  /** Una sola parada en otro mundo: el mundo entero, a sangre. */
  fill: boolean
  tiles: Tile[]
  /** Vacío si los sitios no son un viaje. */
  thread: string
  points: Coordinates[]
  labels: RouteLabel[]
}

export interface RouteView {
  /** El id del cuerpo de la guía: en él se ven las líneas de tiempo de sus pasos. */
  id: string
  /**
   * Un paso nombra varios sitios: no son un viaje, así que solo hay un mapa quieto con todos, sin
   * cámaras ni hilo.
   */
  still: boolean
  stops: PlacedStop[]
  cameras: RouteCamera[]
  /** El Mundo de los Doce primero y, debajo, cada mundo por el que pasa. */
  maps: RouteMap[]
  css: string
}

/** La línea de tiempo de un paso: la usan el paso, la cámara y quien espera en la parada. */
export const stepTimeline = (anchor: string) => `--${anchor}`

/** Lo que se acerca la cámara al parar: una posición mide lo justo para reconocer el sitio. */
function closeUp({ cell }: World): number {
  if (cell.width < 100) return 60 / cell.width
  return (cell.width > 300 ? 97 : 75) / cell.width
}

/** Lo que enseña el panel alrededor de la parada, en sus píxeles: está al 37 % de su alto. */
const VIEW = { side: 240, above: 230, below: 310 }
/** Lo más lejos que se va la cámara en un viaje largo, y lo largo que es para que se aleje. */
const FARTHEST = 0.16
const TRIP = 215
const SHORT_TRIP = 172
/** A cada tanto por ciento del tiempo, la parte del viaje que lleva: sale y llega despacio. */
const TRIP_PARTS = [
  [25, 0.1],
  [50, 0.5],
  [75, 0.9],
] as const

const round = (value: number, digits = 0) => Number(value.toFixed(digits))
const distance = (a: Coordinates, b: Coordinates) => Math.hypot(b.x - a.x, b.y - a.y)

const boxOf = (points: Coordinates[], margin: { x: number; y: number }): Box => {
  const xs = points.map((point) => point.x)
  const ys = points.map((point) => point.y)
  const x = Math.min(...xs) - margin.x
  const y = Math.min(...ys) - margin.y
  return {
    x,
    y,
    width: Math.max(...xs) + margin.x - x,
    height: Math.max(...ys) + margin.y - y,
  }
}

/** El primero de cada clave, en su orden. */
function uniqueBy<T>(items: T[], key: (item: T) => string): T[] {
  const seen = new Set<string>()
  return items.filter((item) => !seen.has(key(item)) && seen.add(key(item)))
}

const pointKey = ({ x, y }: Coordinates) => `${x},${y}`

/** El punto que tira de la curva de un viaje: recto entre vecinas, un poco curvo si es largo. */
function bendOf(from: Coordinates, to: Coordinates): Coordinates {
  const bend = distance(from, to) > 260 ? 0.12 : 0
  return {
    x: (from.x + to.x) / 2 + (to.y - from.y) * bend,
    y: (from.y + to.y) / 2 - (to.x - from.x) * bend,
  }
}

/** Por dónde va el hilo a una parte del viaje (de 0 a 1): la cámara no se sale de él. */
function along(from: Coordinates, to: Coordinates, part: number): Coordinates {
  const bend = bendOf(from, to)
  const at = (a: number, b: number, c: number) =>
    a * (1 - part) ** 2 + 2 * b * part * (1 - part) + c * part ** 2
  return { x: at(from.x, bend.x, to.x), y: at(from.y, bend.y, to.y) }
}

/** El hilo entre las paradas. */
function thread([start, ...rest]: Coordinates[]): string {
  let from = start!
  let path = `M${round(from.x)} ${round(from.y)}`
  for (const to of rest) {
    const { x, y } = bendOf(from, to)
    path += `Q${round(x)} ${round(y)} ${round(to.x)} ${round(to.y)}`
    from = to
  }
  return path
}

/** Las visitas de la ruta: cada vez que cambia de mundo empieza otra. */
function visits(stops: PlacedStop[]): PlacedStop[][] {
  const all: PlacedStop[][] = []
  for (const stop of stops) {
    const current = all.at(-1)
    if (current?.[0]?.world === stop.world) current.push(stop)
    else all.push([stop])
  }
  return all
}

function camera(
  visit: PlacedStop[],
  id: string,
  index: number,
): { camera: RouteCamera; css: string } {
  const world = worldById(visit[0]!.world)!
  const zoom = round(closeUp(world), 3)
  const points = visit.map((stop) => stop.at)
  const trips = points.slice(1).map((point, trip) => distance(points[trip]!, point))
  const total = trips.reduce((sum, length) => sum + length, 0) || 1

  const keyframes: string[] = []
  const played: { name: string; timeline: string; range: string }[] = []
  const opens = visit[0]!
  if (index > 0) {
    const timeline = stepTimeline(opens.anchor)
    keyframes.push(`@keyframes ${id}-llega{to{--route-z:${zoom}}}`)
    played.push(
      { name: 'route-portal', timeline, range: 'cover 36vh cover 60vh' },
      { name: `${id}-llega`, timeline, range: 'cover 36vh cover 66vh' },
    )
  }
  let done = 0
  trips.forEach((length, trip) => {
    if (length === 0) return
    done += length
    const to = visit[trip + 1]!
    const short = length * zoom < SHORT_TRIP
    const away = round(Math.max(FARTHEST, Math.min(zoom, TRIP / length)), 3)
    const moveTo = ({ x, y }: Coordinates) => `--route-x:${round(x, 1)};--route-y:${round(y, 1)}`
    // Primero se aleja, luego viaja y al final se acerca: a media lectura del paso anterior, la
    // cámara apenas se ha movido del sitio.
    const middle = TRIP_PARTS.map(([time, part]) => {
      const zoomOut = part === 0.5 ? `;--route-z:${away}` : ''
      const line = round((done - length * (1 - part)) / total, 4)
      return `${time}%{${moveTo(along(points[trip]!, to.at, part))}${zoomOut};--route-done:${line}}`
    })
    keyframes.push(
      `@keyframes ${id}-${trip}{${short ? '' : middle.join('')}to{${moveTo(to.at)};--route-z:${zoom};--route-done:${round(done / total, 4)}}}`,
    )
    played.push({
      name: `${id}-${trip}`,
      timeline: stepTimeline(to.anchor),
      range: short ? 'cover 42vh cover 62vh' : 'cover 36vh cover 68vh',
    })
  })

  const start = `#${id}{--route-x:${round(opens.at.x, 1)};--route-y:${round(opens.at.y, 1)};--route-z:${index > 0 ? round(zoom * 0.45, 3) : zoom};--route-done:0}`
  const list = (pick: (one: (typeof played)[number]) => string) => played.map(pick).join(',')
  const moves =
    played.length === 0
      ? ''
      : `@supports (animation-timeline:view()){@media (min-width:80rem) and (prefers-reduced-motion:no-preference){#${id}{animation:${list(({ name }) => `${name} linear forwards`)};animation-timeline:${list(({ timeline }) => timeline)};animation-range:${list(({ range }) => range)}}}}`

  const reach = Math.min(Math.max(...trips, 0), VIEW.side / FARTHEST) + VIEW.below / zoom
  return {
    css: `${keyframes.join('')}${start}${moves}`,
    camera: {
      id,
      world,
      first: index === 0,
      opens,
      far: tilesIn(world, levelFor(world, 0.2), boxOf(points, { x: reach, y: reach })),
      near: uniqueBy(
        points.flatMap((point) =>
          tilesIn(world, 0, {
            x: point.x - VIEW.side / zoom,
            y: point.y - VIEW.above / zoom,
            width: (VIEW.side * 2) / zoom,
            height: (VIEW.above + VIEW.below) / zoom,
          }),
        ),
        (tile) => tile.file,
      ),
      thread: thread(points),
      pins: uniqueBy(
        visit.map((stop) => ({ anchor: stop.anchor, at: stop.at, stop })),
        (pin) => pointKey(pin.at),
      ),
    },
  }
}

/** Lo que puede medir el mapa entero: en el móvil, en una tableta y en el panel, ancho y estrecho. */
const FRAMES = [
  { width: 358, height: 192 },
  { width: 720, height: 200 },
  { width: 400, height: 480 },
  { width: 296, height: 528 },
]
/** Lo menos que enseña del Mundo de los Doce: con paradas vecinas, el mapa no se ve borroso. */
const LEAST = { width: 900, height: 620 }

/**
 * Los nombres que caben sin pisarse, ni en el móvil ni en el panel: debajo de su punto o encima. El
 * del sitio o, en un mapa quieto (`people`), el de quien está en él: no hay nada más que lo diga.
 */
function labelsOf(stops: PlacedStop[], box: Box, people: boolean): RouteLabel[] {
  const nameOf = (stop: PlacedStop) => (people && stop.npc) || stop.place
  type Edges = [number, number, number, number]
  const scales = [FRAMES[0]!, FRAMES[3]!].map(({ width, height }) =>
    Math.max(box.width / width, box.height / height),
  )
  // En un mapa quieto los sitios son lo que se viene a ver: ningún nombre los tapa.
  const dots = people ? uniqueBy(stops, (stop) => pointKey(stop.at)) : []
  const taken: Edges[][] = scales.map((scale) =>
    dots.map(({ at: { x, y } }): Edges => {
      const half = 7 * scale
      return [x - half, y - half, x + half, y + half]
    }),
  )
  const all = stops.filter(nameOf)
  // Con su gente, cada punto se nombra una vez: a él se vuelve en otro paso sin decir con quién.
  const named = people ? uniqueBy(all, (stop) => pointKey(stop.at)) : all
  return uniqueBy(named, (stop) => nameOf(stop)!).flatMap((stop): RouteLabel[] => {
    const text = nameOf(stop)!
    const at = (stop.at.x - box.x) / box.width
    const usual = at > 0.62 ? 'end' : at < 0.3 ? 'start' : 'middle'
    const sides = people ? new Set([usual, 'start', 'end', 'middle'] as const) : ([usual] as const)
    for (const { side, above } of [...sides].flatMap((side) => [
      { side, above: false },
      { side, above: true },
    ])) {
      const edges = scales.map((scale): Edges => {
        const width = text.length * 7.4 * scale
        const left = stop.at.x - (side === 'end' ? width : side === 'start' ? 0 : width / 2)
        const top = stop.at.y + (above ? -25 : 9) * scale
        return [left, top, left + width, top + 16 * scale]
      })
      const out = edges.some(([left, , right]) => left < box.x || right > box.x + box.width)
      if (side !== usual && out) continue
      const clashes = edges.some((mine, frame) =>
        taken[frame]!.some(
          (other) =>
            mine[0] < other[2] && other[0] < mine[2] && mine[1] < other[3] && other[1] < mine[3],
        ),
      )
      if (clashes) continue
      edges.forEach((mine, frame) => taken[frame]!.push(mine))
      return [{ text, at: stop.at, side, above }]
    }
    return []
  })
}

function wholeMap(world: World, stops: PlacedStop[], still: boolean): RouteMap {
  const points = uniqueBy(
    stops.map((stop) => stop.at),
    pointKey,
  )
  const isMain = world.id === MAIN_WORLD
  const fill = !isMain && points.length === 1
  const tight = boxOf(points, { x: 0, y: 0 })
  const margin = isMain
    ? {
        x: Math.max(tight.width * 0.16, (LEAST.width - tight.width) / 2, 170),
        y: Math.max(tight.height * 0.23, (LEAST.height - tight.height) / 2, 195),
      }
    : { x: world.cell.width * 1.2, y: world.cell.height * 1.2 }
  const box = fill
    ? { x: 0, y: 0, width: world.width, height: world.height }
    : boxOf(points, margin)

  // El mapa llena su marco, que no tiene las proporciones de la ruta: hacen falta más teselas.
  const seen = FRAMES.map(({ width, height }) => {
    const ratio = width / height
    return {
      width: Math.max(box.width, box.height * ratio),
      height: Math.max(box.height, box.width / ratio),
    }
  })
  const width = Math.max(...seen.map((frame) => frame.width))
  const height = Math.max(...seen.map((frame) => frame.height))
  const around = {
    x: box.x + (box.width - width) / 2,
    y: box.y + (box.height - height) / 2,
    width,
    height,
  }
  const scale = Math.max(
    ...FRAMES.map((frame) => Math.min(frame.width / box.width, frame.height / box.height)),
  )
  return {
    world,
    box,
    fill,
    // El nivel 0 es solo de la cámara: aquí hace falta un formato que entienda todo navegador.
    tiles: tilesIn(world, Math.max(1, levelFor(world, scale * 1.2)), fill ? box : around),
    thread: still ? '' : thread(points.length > 1 ? stops.map((stop) => stop.at) : points),
    points,
    labels: isMain ? labelsOf(stops, box, still) : [],
  }
}

/**
 * Lo que pinta la ruta de una guía, o null si no quedan dos sitios que se puedan dibujar. `prefix`
 * va delante de cada id, los de los pasos también: el catálogo enseña varias en una página.
 */
export function routeView(
  route: RouteStop[] | null | undefined,
  { prefix = '' }: { prefix?: string } = {},
): RouteView | null {
  const stops = (route ?? []).flatMap((stop): PlacedStop[] => {
    const world = worldById(stop.world)
    const at = world && worldPoint(world, stop)
    return at ? [{ ...stop, at, anchor: `${prefix}${stepAnchor(stop.step)}` }] : []
  })
  if (new Set(stops.map((stop) => `${stop.world}:${pointKey(stop)}`)).size < 2) return null

  const id = `${prefix}ruta`
  const still = stops.some((stop) =>
    stops.some((other) => other.step === stop.step && pointKey(other) !== pointKey(stop)),
  )
  const worlds = [...new Set(stops.map((stop) => stop.world))].sort(
    (a, b) => Number(b === MAIN_WORLD) - Number(a === MAIN_WORLD),
  )
  const maps = worlds.map((world) =>
    wholeMap(
      worldById(world)!,
      stops.filter((stop) => stop.world === world),
      still,
    ),
  )
  if (still) return { id, still, stops, cameras: [], maps, css: '' }

  const cameras = visits(stops).map((visit, index) => camera(visit, `${id}-${index}`, index))
  const later = stops.slice(1).map((stop) => stop.anchor)
  const scope = later.map(stepTimeline).join(',')
  const lines = later
    .map((anchor) => `#${anchor}{view-timeline:${stepTimeline(anchor)} block}`)
    .join('')

  return {
    id,
    still,
    stops,
    cameras: cameras.map((one) => one.camera),
    maps,
    css: `${cameras.map((one) => one.css).join('')}#${id}{timeline-scope:${scope}}${lines}`,
  }
}
