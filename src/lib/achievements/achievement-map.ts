// Un logro en el mapa del juego (docs/agents/design/achievements-dofus.md, Achievement page): en qué
// mundo está, quién espera en cada sitio y por dónde va la ruta. Código puro. El encuadre lo hace el
// CSS con estas mismas cuentas (achievement-map.pcss), así que el mapa se ve sin JavaScript.
import type { ImageAsset } from '@/components/ui/types'
import { MAIN_WORLD, questSpots, type RouteQuest, type RouteSpot } from '@/lib/guides/route'
import {
  levelFor,
  tileLevels,
  tilesIn,
  worldById,
  type Tile,
  type World,
} from '@/lib/guides/worlds'

import { mapStops, type MapStop } from './map-stops'

/** Lo que hace falta de una subzona, por su ID del juego. */
export interface MapSubArea {
  name: string
  worldId?: number | null
  background?: ImageAsset
}

/** Alguien o algo con su nombre y, si lo hay, su dibujo. */
export interface MapFigure {
  name: string
  image?: ImageAsset
}

/** Una misión del logro, en el orden de la lista: las comunes y las de cada vía. */
export interface MapQuest {
  title: string
  /** La misión del juego; null en una fila a elegir, que no se sabe dónde está. */
  quest: RouteQuest | null
  /** Su vía, desde 0; sin ella, es de todas. */
  path?: number
  giver?: MapFigure
  /** El jefe de su mazmorra, si es de una sola. */
  boss?: MapFigure
}

/** Cómo se ve un sitio: una persona, un jefe, quien las da todas, el paisaje o solo un punto. */
export type PinLook = 'npc' | 'boss' | 'giver' | 'place' | 'dot'

export interface MapPin {
  at: MapStop
  /** Sus misiones, por su lugar en la lista. */
  quests: number[]
  /** Las mismas, por tramos: de la primera a la última de cada uno. */
  runs: [first: number, last: number][]
  /** Cuántos números se ven a la vez, los de una vía: un tramo cuenta por dos. */
  numbers: number
  name: string
  look: PinLook
  image?: ImageAsset
  /** Cuánto se aparta de su sitio para no tapar a otro, en cada FRAMES. */
  away: MapStop[]
}

/** Un tramo de la ruta: el que lleva a esa misión. */
export interface MapLeg {
  d: string
  quest: number
  path?: number
}

/** Lo que se encuadra: el centro, lo que miden sus sitios y a cuánto se quedan sus figuras. */
export type MapView = Pick<AchievementMap, 'center' | 'size' | 'scale'>

export interface AchievementMap {
  world: World
  /** Lo que tiene que caber: el centro y lo que miden sus sitios, en unidades del dibujo. */
  center: MapStop
  size: MapStop
  pins: MapPin[]
  legs: MapLeg[]
  /** Por dónde pasa cada misión, para enseñarlo al señalarla. */
  stops: MapStop[][]
  /** Dónde está cada misión, o null. */
  places: (MapStop | null)[]
  /** Todas las da la misma persona: cada una está donde se hace. */
  sole: boolean
  /** El dibujo de lejos (solo fuera del Mundo de los Doce, que tiene el suyo) y el de cerca. */
  far: Tile[]
  near: Tile[]
  /** A cuánto se quedan las figuras para caber, en cada FRAMES. */
  scale: number[]
  /** Sin misiones comunes, el encuadre de cada vía: el mapa va de uno a otro al elegirla. */
  views?: MapView[]
}

/** El borde dibujado del Mundo de los Doce, que no se enseña de cerca. */
export const MAP_EDGE = 170
const edgeOf = (world: World) => (world.id === MAIN_WORLD ? MAP_EDGE : 0)

/** Una ventana del mapa, medida en dieciseisavos de rem: el rem del sitio no son 16 píxeles. */
interface Frame {
  width: number
  height: number
  /** Lo que llega a medir en su tramo: los sitios se separan y cambia el margen que les queda. */
  widest: number
  tallest: number
  /** Lo que se deja libre: la niebla de la izquierda, las figuras arriba, los nombres abajo. */
  left: number
  right: number
  top: number
  bottom: number
  /** Lo que mide como mucho una posición del juego: más cerca, el dibujo se ve borroso. */
  cell: number
  /** Lo que miden las figuras y si se leen los nombres. */
  tall: Record<PinLook, number>
  names: boolean
}

const PHONE: Frame = {
  width: 390,
  height: 338,
  widest: 930,
  tallest: 500,
  left: 36,
  right: 36,
  top: 76,
  bottom: 72,
  cell: 40,
  tall: { npc: 60, boss: 48, giver: 76, place: 52, dot: 8 },
  names: false,
}
/** La niebla por la que el mapa entra en la página, en partes de su ancho. */
const FOG = 0.13
const desktop = (width: number, height: number, widest = width, tallest = height): Frame => ({
  width,
  height,
  widest,
  tallest,
  left: width * FOG + 64,
  right: 72,
  top: 120,
  bottom: 88,
  cell: 68,
  tall: { npc: 96, boss: 76, giver: 120, place: 76, dot: 8 },
  names: true,
})

/**
 * La ventana más pequeña de cada tramo de achievement-map.pcss: el móvil, un portátil estrecho, el
 * escritorio y una pantalla ancha. Lo que cabe en ella cabe en todas las de su tramo.
 */
export const FRAMES: readonly Frame[] = [
  PHONE,
  desktop(525, 384, 772, 475),
  desktop(772, 384, 1184, 553),
  desktop(1184, 480, 1700, 608),
]
/** Las que más mapa enseñan, en una tableta y en el escritorio: solo cuentan para las teselas. */
const WIDEST: readonly Frame[] = [{ ...PHONE, width: 930, height: 500 }, desktop(1600, 608)]
/** La de un escritorio corriente, que decide de cuánto detalle son. */
const TYPICAL = desktop(900, 520)

type Subject = Pick<AchievementMap, 'center' | 'size' | 'world'>

/** Los píxeles por unidad del dibujo y dónde cae su esquina: la misma cuenta que el CSS. */
export function frameView({ center, size, world }: Subject, frame: Frame) {
  const edge = edgeOf(world)
  const { width, height, left, right, top, bottom } = frame
  const fits = Math.min(
    (width - left - right) / Math.max(size[0], 1),
    (height - top - bottom) / Math.max(size[1], 1),
    frame.cell / world.cell.width,
  )
  const fills = Math.max(width / (world.width - 2 * edge), height / (world.height - 2 * edge))
  const scale = Math.max(fits, fills)
  const corner = (middle: number, at: number, room: number, whole: number) =>
    Math.min(-edge * scale, Math.max(room - (whole - edge) * scale, middle - at * scale))
  return {
    scale,
    x: corner((left + width - right) / 2, center[0], width, world.width),
    y: corner((top + height - bottom) / 2, center[1], height, world.height),
  }
}

/** Lo que mide la letra del nombre de un sitio, en píxeles, y su línea más larga. */
const NAME_SIZE = 14
const LINE = 128
/** El ancho de cada letra en esa fuente, en partes de su tamaño. */
const LETTERS: [RegExp, number][] = [
  [/[\sijlí.,'’]/u, 0.31],
  [/[frt]/u, 0.42],
  [/[mwMW]/u, 0.93],
  [/[A-ZÁÉÍÓÚÑ]/u, 0.74],
]
const OTHER_LETTER = 0.63

const textWidth = (text: string) =>
  [...text].reduce(
    (sum, letter) => sum + (LETTERS.find(([some]) => some.test(letter))?.[1] ?? OTHER_LETTER),
    0,
  ) * NAME_SIZE

/** Cuántas líneas ocupan unas palabras si ninguna línea pasa de ese ancho. */
function linesIn(words: number[], limit: number): number {
  let lines = 1
  let used = 0
  for (const word of words) {
    const next = used ? used + textWidth(' ') + word : word
    const breaks = used > 0 && next > limit
    if (breaks) lines += 1
    used = breaks ? word : next
  }
  return lines
}

/** El nombre partido como lo parte el CSS (text-wrap: balance): sus líneas y la más larga. */
export function placeLabel(name: string): { lines: number; width: number } {
  const words = name.split(/\s+/u).map(textWidth)
  const lines = linesIn(words, LINE)
  let width = Math.max(...words)
  while (width < LINE && linesIn(words, width) > lines) width += 2
  return { lines, width }
}

interface Standing {
  x: number
  y: number
  half: number
  /** Lo que ocupa por encima y por debajo de sus pies. */
  above: number
  below: number
}

function standing(pin: Omit<MapPin, 'away'>, frame: Frame, scale: number, at: MapStop): Standing {
  const above = pin.look === 'dot' ? frame.tall.dot : frame.tall[pin.look] * scale
  const ratio = pin.look === 'place' || !pin.image ? 1 : pin.image.width / pin.image.height
  const label = frame.names ? placeLabel(pin.name) : { lines: 0, width: 0 }
  const pill = pin.numbers * (frame.names ? 24 : 20) + 4
  return {
    x: at[0],
    y: at[1],
    half: Math.max(above * ratio, label.width, pill) / 2 + 4,
    above,
    below: (pin.quests.length ? (frame.names ? 30 : 26) : 2) + label.lines * 15.5,
  }
}

/** Cuánto se pisan dos: lo que hay que apartarlos a lo ancho y a lo alto. */
const overlap = (a: Standing, b: Standing): MapStop => [
  a.half + b.half - Math.abs(a.x - b.x),
  Math.min(a.y + a.below, b.y + b.below) - Math.max(a.y - a.above, b.y - b.above),
]

const MOST_ROUNDS = 160
/** Lo que se deja libre junto al borde de la ventana. */
const RIM = 8

/** Hasta dónde se puede apartar cada uno sin salirse, en las ventanas de los extremos de su tramo. */
interface Reach {
  x: MapStop
  y: MapStop
}

const within = (one: Standing, { x, y }: Reach): Standing => ({
  ...one,
  x: Math.min(x[1], Math.max(x[0], one.x)),
  y: Math.min(y[1], Math.max(y[0], one.y)),
})

/** Los mismos, cada uno apartado lo suyo. */
const shifted = (all: Standing[], by: MapStop[]) =>
  all.map((one, i) => ({ ...one, x: one.x + by[i]![0], y: one.y + by[i]![1] }))

/** Los aparta poco a poco hasta que nadie tapa a nadie. `across`: cuánto prefiere a lo ancho. */
function spread(start: Standing[], reach: Reach[], across: number): Standing[] {
  let all = start.map((one) => ({ ...one }))
  for (let round = 0; round < MOST_ROUNDS; round += 1) {
    let moved = false
    all.forEach((a, i) => {
      for (const b of all.slice(i + 1)) {
        const [wide, tall] = overlap(a, b)
        if (wide <= 0 || tall <= 0) continue
        moved = true
        if (wide < tall * across) {
          const step = (wide / 2 + 0.5) * (a.x <= b.x ? 1 : -1)
          a.x -= step
          b.x += step
        } else {
          const step = (tall / 2 + 0.5) * (a.y <= b.y ? 1 : -1)
          a.y -= step
          b.y += step
        }
      }
    })
    all = all.map((one, i) => within(one, reach[i]!))
    if (!moved) break
  }
  return all
}

/** Lo que se siguen pisando, en píxeles cuadrados. */
const clash = (all: Standing[]) =>
  all.reduce(
    (total, a, i) =>
      total +
      all.slice(i + 1).reduce((sum, b) => {
        const [wide, tall] = overlap(a, b)
        return wide > 2 && tall > 2 ? sum + wide * tall : sum
      }, 0),
    0,
  )

const SCALES = [1, 0.86, 0.74, 0.62]
const ACROSS = [1.2, 2.6, 0.6, 1.8, 0.9, 4]
/** Con cuánto de lo que se pisaban basta para encogerlos un paso. */
const WORTH_IT = 0.5

/** Los sitios de verdad en una ventana. */
function placesIn(pins: Pick<MapPin, 'at'>[], subject: Subject, frame: Frame): MapStop[] {
  const { x, y, scale } = frameView(subject, frame)
  return pins.map(({ at }) => [x + at[0] * scale, y + at[1] * scale])
}

/** Dónde se queda cada uno en una ventana: a su tamaño si caben y, si no, más pequeños. */
function arrange(pins: Omit<MapPin, 'away'>[], subject: Subject, frame: Frame) {
  const places = placesIn(pins, subject, frame)
  const { width, widest, height, tallest } = frame
  const views = [
    { width, height },
    { width: widest, height },
    { width, height: tallest },
  ].map((size) => ({
    ...size,
    // Cuánto cambian de sitio los de verdad respecto a la ventana más pequeña.
    by: placesIn(pins, subject, {
      ...frame,
      ...(frame.names && { left: size.width * FOG + 64 }),
      ...size,
    }).map(([x, y], i): MapStop => [x - places[i]![0], y - places[i]![1]]),
  }))
  const low = frame.names ? 34 : RIM + 20
  // Se aparta lo mismo en todo su tramo: manda la que deja menos sitio.
  const reachOf = ({ half, above, below }: Standing, i: number): Reach => {
    const room = views.map(({ width, height, by }) => ({
      left: half + (frame.names ? width * FOG : RIM) - by[i]![0],
      right: width - half - RIM - by[i]![0],
      up: above + RIM - by[i]![1],
      down: height - below - low - by[i]![1],
    }))
    return {
      x: [Math.max(...room.map((one) => one.left)), Math.min(...room.map((one) => one.right))],
      y: [Math.max(...room.map((one) => one.up)), Math.min(...room.map((one) => one.down))],
    }
  }
  let best: { away: MapStop[]; scale: number; left: number } | undefined
  for (const scale of SCALES) {
    const start = pins.map((pin, index) => standing(pin, frame, scale, places[index]!))
    const reach = start.map(reachOf)
    const inside = start.map((one, i) => within(one, reach[i]!))
    // Se prueba desde cada ventana y desde dentro del borde: dos que no se pisan en la más pequeña
    // pueden cruzarse al apartarse, y pisarse en una mayor, donde sus sitios están más separados.
    const tries = views.flatMap(({ by }) => {
      const back = by.map(([x, y]): MapStop => [-x, -y])
      const there = reach.map(({ x, y }, i): Reach => {
        const [dx, dy] = by[i]!
        return { x: [x[0] + dx, x[1] + dx], y: [y[0] + dy, y[1] + dy] }
      })
      return [start, inside].flatMap((from) =>
        ACROSS.map((across) => () => shifted(spread(shifted(from, by), there, across), back)),
      )
    })
    for (const attempt of tries) {
      const all = attempt()
      const left = views.reduce((sum, { by }) => sum + clash(shifted(all, by)), 0)
      // Encoger solo compensa si despeja de verdad.
      if (best && left >= best.left * (scale < best.scale ? WORTH_IT : 1)) continue
      const away = all.map((one, index): MapStop => [
        Math.round(one.x - places[index]![0]),
        Math.round(one.y - places[index]![1]),
      ])
      best = { away, scale, left }
      if (left < 1) return best
    }
  }
  return best!
}

/** Un tramo: recto entre vecinos, un poco curvo si es largo. */
function curve(from: MapStop, to: MapStop, world: World): string {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]]
  const bend = Math.hypot(dx, dy) > world.cell.width * 1.5 ? 0.13 : 0
  const x = Math.round((from[0] + to[0]) / 2 + dy * bend)
  const y = Math.round((from[1] + to[1]) / 2 - dx * bend)
  return `M${from.join(' ')}Q${x} ${y} ${to.join(' ')}`
}

const worldOf = (spot: RouteSpot, subAreas: ReadonlyMap<number, MapSubArea>) =>
  subAreas.get(spot.subAreaId ?? NaN)?.worldId ?? null

/**
 * Los sitios de una misión que están en un mundo. Un interior no dice en cuál: es del Mundo de los
 * Doce si la misión no tiene nada en otro.
 */
function spotsIn(quest: RouteQuest, world: World, subAreas: ReadonlyMap<number, MapSubArea>) {
  const known = new Set(questSpots(quest).flatMap((spot) => worldOf(spot, subAreas) ?? []))
  const inside = world.id === MAIN_WORLD && (known.size === 0 || known.has(MAIN_WORLD))
  const here = (spot: RouteSpot) => {
    const at = worldOf(spot, subAreas)
    return at === null ? inside : at === world.id
  }
  const none: ReadonlySet<number> = new Set()
  const stopsOf = (spots: RouteSpot[]) =>
    mapStops([{ startPositions: spots.filter(here) }], none, world.id)
  return {
    start: stopsOf([...(quest.startPositions ?? [])]),
    stops: stopsOf((quest.stages ?? []).flatMap((stage) => stage.objectives ?? [])),
  }
}

/** El mundo en el que están más misiones; en un empate, el de los Doce. */
function mostlyIn(quests: MapQuest[], subAreas: ReadonlyMap<number, MapSubArea>): World {
  const counts = new Map<number, number>()
  for (const { quest } of quests) {
    const at = questSpots(quest).flatMap((spot) => worldOf(spot, subAreas) ?? [])[0]
    if (at !== undefined && worldById(at)) counts.set(at, (counts.get(at) ?? 0) + 1)
  }
  const [best] = [...counts].sort(
    ([a, times], [b, more]) =>
      more - times || Number(b === MAIN_WORLD) - Number(a === MAIN_WORLD) || a - b,
  )
  return worldById(best?.[0] ?? MAIN_WORLD)!
}

/** De qué subzona es una misión: la del primer sitio que la dice. */
export function questSubArea(
  quest: RouteQuest | null,
  subAreas: ReadonlyMap<number, MapSubArea>,
): MapSubArea | undefined {
  return questSpots(quest).flatMap((spot) => subAreas.get(spot.subAreaId ?? NaN) ?? [])[0]
}

/** Desde cuántas seguidas van en un solo tramo («4-9»): una a una no cabrían. */
const RUN = 4

/** Las misiones de un sitio por tramos, sin mezclar vías, y cuántos números se ven a la vez. */
function runsOf(own: number[], quests: MapQuest[]): Pick<MapPin, 'runs' | 'numbers'> {
  const joined: MapPin['runs'] = []
  for (const index of own) {
    const last = joined.at(-1)
    if (last && last[1] === index - 1 && quests[last[1]]!.path === quests[index]!.path) {
      last[1] = index
    } else joined.push([index, index])
  }
  const runs = joined.flatMap(([first, last]): MapPin['runs'] =>
    last - first + 1 < RUN
      ? Array.from({ length: last - first + 1 }, (_, i) => [first + i, first + i])
      : [[first, last]],
  )
  const shown = (path?: number) =>
    runs
      .filter(([first]) => [undefined, path].includes(quests[first]!.path))
      .reduce((sum, [first, last]) => sum + (first === last ? 1 : 2), 0)
  return { runs, numbers: Math.max(0, ...own.map((index) => shown(quests[index]!.path))) }
}

/** El logro en el mapa, o null si no se sabe dónde está ninguna de sus misiones. */
export function achievementMap(
  quests: MapQuest[],
  subAreas: ReadonlyMap<number, MapSubArea>,
): AchievementMap | null {
  const world = mostlyIn(quests, subAreas)
  const found = quests.map(({ quest }) =>
    quest ? spotsIn(quest, world, subAreas) : { start: [], stops: [] },
  )
  const givers = new Set(quests.map((one) => one.giver?.name))
  const sole =
    quests.length > 1 &&
    givers.size === 1 &&
    !givers.has(undefined) &&
    found.every(({ start, stops }) => start.length > 0 && stops.length > 0)
  // Quien las da todas une las vías: se ve con las de todas.
  const paths = new Set(quests.map(({ path }) => path))
  const apart = !sole && paths.size > 1 && !paths.has(undefined)
  const places = found.map(({ start, stops }) =>
    sole ? stops[0]! : (start[0] ?? stops[0] ?? null),
  )

  const pins = new Map<string, Omit<MapPin, 'away' | 'runs' | 'numbers'>>()
  quests.forEach((one, index) => {
    const at = places[index]
    if (!at) return
    const scene = questSubArea(one.quest, subAreas)
    const who = sole ? one.boss : one.giver
    const name = who?.name ?? (sole ? one.title : (scene?.name ?? one.title))
    const key = `${at.join()}|${name}${apart ? `|${one.path}` : ''}`
    const same = pins.get(key)
    if (same) return void same.quests.push(index)
    const image = who?.image ?? scene?.background
    const look: PinLook = who?.image ? (sole ? 'boss' : 'npc') : image ? 'place' : 'dot'
    pins.set(key, { at, quests: [index], name, look, ...(image && { image }) })
  })
  if (pins.size === 0) return null
  if (sole) {
    const { name, image } = quests[0]!.giver!
    const look = image ? 'giver' : 'dot'
    pins.set('giver', { at: found[0]!.start[0]!, quests: [], name, look, ...(image && { image }) })
  }

  const all = [...pins.values()].map((pin) => ({ ...pin, ...runsOf(pin.quests, quests) }))
  const whole = viewOf(all, world)
  const own = apart
    ? Array.from({ length: Math.max(...quests.map(({ path }) => path!)) + 1 }, (_, path) =>
        all.filter((pin) => quests[pin.quests[0]!]!.path === path),
      ).map((pins) => ({ pins, view: pins.length > 0 ? viewOf(pins, world) : whole }))
    : [{ pins: all, view: whole }]
  const away = new Map(own.flatMap(({ pins, view }) => pins.map((pin, i) => [pin, view.away[i]!])))
  const views = own.map(({ view: { center, size, scale } }) => ({ center, size, scale }))

  return {
    world,
    center: whole.center,
    size: whole.size,
    pins: all.map((pin) => ({ ...pin, away: away.get(pin)! })),
    scale: whole.scale,
    ...(apart && { views }),
    legs: legsOf(quests, places, sole ? found[0]!.start[0]! : null, world),
    stops: found.map(({ stops }) => stops),
    places,
    sole,
    ...drawings(world, views),
  }
}

/** El encuadre de unas figuras y cuánto se aparta cada una para que quepan todas. */
function viewOf(pins: Omit<MapPin, 'away'>[], world: World): MapView & { away: MapStop[][] } {
  const ends = (values: number[]): MapStop => [Math.min(...values), Math.max(...values)]
  const [[x0, x1], [y0, y1]] = [
    ends(pins.map(({ at }) => at[0])),
    ends(pins.map(({ at }) => at[1])),
  ]
  const center: MapStop = [Math.round((x0 + x1) / 2), Math.round((y0 + y1) / 2)]
  const size: MapStop = [x1 - x0, y1 - y0]
  const arranged = FRAMES.map((frame) => arrange(pins, { world, center, size }, frame))
  return {
    center,
    size,
    scale: arranged.map(({ scale }) => scale),
    away: pins.map((_, index) => arranged.map(({ away }) => away[index]!)),
  }
}

/** La ruta: de quien las da a cada una o, si no, de cada misión a la siguiente de su vía. */
function legsOf(
  quests: MapQuest[],
  places: (MapStop | null)[],
  giver: MapStop | null,
  world: World,
): MapLeg[] {
  const legs: MapLeg[] = []
  const last = new Map<number | undefined, MapStop>()
  quests.forEach(({ path }, index) => {
    const to = places[index]
    if (!to) return
    const from = giver ?? last.get(path) ?? last.get(undefined)
    last.set(path, to)
    if (!from || from.join() === to.join()) return
    legs.push({ d: curve(from, to, world), quest: index, ...(path !== undefined && { path }) })
  })
  return legs
}

/** Las teselas de lo que se ve en cualquier ventana. Cada una se pide solo si llega a verse. */
function drawings(world: World, views: MapView[]): { far: Tile[]; near: Tile[] } {
  const whole = { x: 0, y: 0, width: world.width, height: world.height }
  const farthest = tileLevels(world).length - 1
  const far = world.id === MAIN_WORLD ? [] : tilesIn(world, farthest, whole)
  const near = new Map<string, Tile>()
  for (const view of views) {
    const subject = { world, ...view }
    // Nítido también en una pantalla densa, sin bajar el doble de dibujo.
    const level = levelFor(world, frameView(subject, TYPICAL).scale * 1.4)
    // El mapa entero del Mundo de los Doce ya se ve así de cerca (public/img/mundo).
    if (level >= Math.min(farthest, 2)) continue
    for (const frame of [...FRAMES, ...WIDEST]) {
      const { scale, x, y } = frameView(subject, frame)
      const seen = {
        x: -x / scale,
        y: -y / scale,
        width: frame.width / scale,
        height: frame.height / scale,
      }
      for (const tile of tilesIn(world, level, seen)) near.set(tile.file, tile)
    }
  }
  return { far, near: [...near.values()] }
}
