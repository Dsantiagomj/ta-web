// La ruta de la misión (DESIGN.md, Quest route): por dónde pasa una guía, parada a parada. Código
// puro: las posiciones salen del texto de Torre, y quién te espera y en qué mapa está, de los
// objetivos que el juego da para la misión. Lo lee de Payload ./route-read.ts.
import type { ImageAsset } from '@/components/ui/types'
import { fold } from '@/lib/text/fold'

import { formatCoordinates, splitCoordinates, type Coordinates } from './coordinates'
import type { GuideContent, GuideStep } from './page'
import { stepCoordinates, stepText } from './step-nav'
import { worldsNamedIn } from './worlds'

/** El Mundo de los Doce, el mapa grande del juego. */
export const MAIN_WORLD = 1

type Maybe<T> = T | null | undefined

/** Una parada de la ruta. */
export interface RouteStop extends Coordinates {
  /** El paso de la guía que lleva a ella, desde 0 (su ancla: stepAnchor). */
  step: number
  /** El mapa del mundo en el que está; 1 es el Mundo de los Doce. */
  world: number
  /** La subzona: «Pueblo de Pandala», y su ID del juego. */
  place?: string
  subAreaId?: number
  /** Quién te espera ahí, si la misión lo dice. */
  npc?: string
  /** Su render. */
  image?: ImageAsset
  /** El paisaje de la subzona, solo si no hay a quién enseñar. */
  scene?: ImageAsset
}

/** Un paso con posición y su texto, para saber a quién nombra. */
export interface RouteStep extends Coordinates {
  step: number
  text: string
}

/** Lo que hace falta de la misión guardada. */
export interface RouteQuest {
  startPositions?: Maybe<RouteSpot[]>
  stages?: Maybe<{ objectives?: Maybe<RouteSpot[]> }[]>
}

/** Un sitio de la misión: donde empieza o el de un objetivo. */
export interface RouteSpot {
  x?: Maybe<number>
  y?: Maybe<number>
  npcId?: Maybe<number>
  subAreaId?: Maybe<number>
}

export interface RouteNpc {
  dofusId: number
  name: string
  image?: ImageAsset
}

export interface RouteSubArea {
  dofusId: number
  name: string
  worldId?: Maybe<number>
  /** Sus posiciones de exterior, como las guarda positionsText. */
  positions?: Maybe<string>
  background?: ImageAsset
}

/** Una posición como la guarda una subzona: «4,-19». */
const positionKey = ({ x, y }: Coordinates) => `${x},${y}`

/** Las posiciones de una subzona en un solo texto: «4,-19 5,-19». */
export const positionsText = (positions: Coordinates[]): string =>
  [...new Set(positions.map(positionKey))].join(' ')

const positionsOf = (subArea: RouteSubArea) => subArea.positions?.split(' ') ?? []

/** Si la guía pasa por más de una posición: sin eso no hay ruta que enseñar. */
export const hasRoute = (steps: RouteStep[]) => new Set(steps.map(positionKey)).size > 1

/** Dónde acaba una frase. Los párrafos de un paso van pegados: «los Doce.Etapa 4». */
const SENTENCE_END = /[.!?:](?=\s|\p{Lu}|$)/u

/**
 * Todos los sitios de un paso, una vez cada uno: el del panel y los que nombra su texto. El texto
 * de cada uno es el trozo de su frase que lleva a él: así «acusa a Stok [-50,45]» es de Stok.
 */
function stepSites(step: GuideStep, index: number): RouteStep[] {
  const sites = new Map<string, RouteStep>()
  let before = ''
  for (const part of splitCoordinates(stepText(step))) {
    if (typeof part === 'string') {
      before = part.split(SENTENCE_END).at(-1)!
      continue
    }
    const key = positionKey(part)
    const text = `${before}${formatCoordinates(part)}`
    if (!sites.has(key)) sites.set(key, { step: index, x: part.x, y: part.y, text })
    before = ''
  }
  const own = stepCoordinates(step)
  if (!own || sites.has(positionKey(own))) return [...sites.values()]
  return [{ step: index, x: own.x, y: own.y, text: '' }, ...sites.values()]
}

/**
 * Los pasos con posición: la del panel y, si no, la primera que nombra el paso. Si así la guía no
 * sale de un sitio pero sus pasos nombran más (dos barcos que llevan al mismo templo, a quién
 * acusar según lo que te toque), todos; y el de donde empieza la misión, si el texto no lo dice.
 */
export function routeSteps(content: GuideContent, quest?: Maybe<RouteQuest>): RouteStep[] {
  const steps = content.steps.flatMap((step, index) => {
    const at = stepCoordinates(step)
    return at ? [{ step: index, x: at.x, y: at.y, text: stepText(step) }] : []
  })
  if (hasRoute(steps)) return steps
  const sites = content.steps.flatMap(stepSites)
  if (!hasRoute(sites)) return steps
  const starts = (quest?.startPositions ?? []).flatMap(({ x, y }) =>
    x != null && y != null ? [{ step: 0, x, y, text: '' }] : [],
  )
  const said = starts.some((start) => sites.some((site) => sameSpot(start, site)))
  return said ? sites : [...starts.slice(0, 1), ...sites]
}

/** Los sitios de la misión en su orden: primero donde empieza y luego cada objetivo. */
export const questSpots = (quest: Maybe<RouteQuest>): RouteSpot[] => [
  ...(quest?.startPositions ?? []),
  ...(quest?.stages ?? []).flatMap((stage) => stage.objectives ?? []),
]

export const sameSpot = (spot: RouteSpot, at: Coordinates) => spot.x === at.x && spot.y === at.y

/** Un trozo del texto de un paso que puede ser un nombre, y dónde está. */
export interface Mention {
  name: string
  from: number
  to: number
}

/** Las palabras que tiene, como mucho, el nombre de un personaje. */
const LONGEST_NAME = 6

/**
 * Lo que puede ser el nombre de un personaje en un texto: desde cada palabra con mayúscula, sola y
 * con las que la siguen hasta la puntuación. Sirve para buscar en los personajes guardados.
 */
export function namesIn(text: string): Mention[] {
  const words = [...text.matchAll(/\S+/g)].map(({ 0: word, index }) => ({
    from: index + /^[^\p{L}\p{N}]*/u.exec(word)![0].length,
    to: index + word.replace(/[^\p{L}\p{N}]+$/u, '').length,
    ends: /[^\p{L}\p{N}]$/u.test(word),
  }))
  return words.flatMap(({ from }, first) => {
    if (!/\p{Lu}/u.test(text.charAt(from))) return []
    const mentions: Mention[] = []
    for (const { to, ends } of words.slice(first, first + LONGEST_NAME)) {
      if (to <= from) break
      mentions.push({ name: text.slice(from, to), from, to })
      if (ends) break
    }
    return mentions
  })
}

/**
 * A quién nombra un paso, de los personajes que hay: el más cercano a la posición. Detrás de «de»
 * no hay nadie esperando: «el taller de Ross», «la isla de Moon», «de parte de Fallanster».
 */
function namedNpc(
  text: string,
  at: Coordinates,
  npcs: Map<string, RouteNpc>,
): RouteNpc | undefined {
  const found = namesIn(text).flatMap((mention) => {
    // «Una» se llama un personaje, y también empiezan así muchas frases.
    const npc = mention.name.length > 3 ? npcs.get(fold(mention.name)) : undefined
    const belongs = /(^|\s)del?\s+$/i.test(text.slice(0, mention.from))
    return npc ? [{ ...mention, npc, belongs }] : []
  })
  const written = text.search(new RegExp(`\\[\\s*${at.x}\\s*,\\s*${at.y}\\s*\\]`))
  const from = Math.max(written, 0)
  const away = (mention: Mention) => Math.max(from - mention.to, mention.from - from)
  return found
    .filter(
      (one) =>
        !one.belongs &&
        !found.some(
          (other) =>
            other.from <= one.from && one.to <= other.to && other.name.length > one.name.length,
        ),
    )
    .sort((a, b) => away(a) - away(b))[0]?.npc
}

/** Con quién dice el paso que hables: «habla con el Maestro Turtoga», «hablar con Fred». */
const TALKS_TO = /(?:^|\s)con\s+(?:el\s+|la\s+)?((?:\p{Lu}\S*\s*)+)/gu

/**
 * Si quien la misión pone en la posición puede ser de quien habla el paso. Torre lo escribe a veces
 * de otra manera («Fred», «Jagakuq» por Jangakuq): basta con que dos palabras empiecen igual. Si el
 * paso manda hablar con otro, más vale enseñar el sitio que a quien no es.
 */
function maybeSaid(text: string, npc: RouteNpc): boolean {
  const start = (word: string) => fold(word).slice(0, 2)
  const said = [...text.matchAll(TALKS_TO)].flatMap(([, names]) => names!.trim().split(/\s+/))
  const own = new Set(npc.name.split(/\s+/).map(start))
  return said.length === 0 || said.some((word) => own.has(start(word)))
}

/**
 * Los personajes por su nombre; de varios con el mismo, el de la misión y, si no, uno dibujado. Los
 * que se llaman como una subzona no cuentan: el paso habla del sitio.
 */
function npcsByName(
  npcs: RouteNpc[],
  quest: RouteSpot[],
  subAreas: RouteSubArea[],
): Map<string, RouteNpc> {
  const own = new Set(quest.map((spot) => spot.npcId))
  const rank = (npc: RouteNpc) => Number(own.has(npc.dofusId)) * 2 + Number(!!npc.image)
  const sorted = [...npcs].sort((a, b) => rank(a) - rank(b) || b.dofusId - a.dofusId)
  const places = new Set(subAreas.map((subArea) => fold(subArea.name)))
  return new Map(
    sorted.flatMap((npc) => {
      const name = fold(npc.name)
      return places.has(name) ? [] : [[name, npc]]
    }),
  )
}

interface Place {
  world: number
  subArea?: RouteSubArea
}

/**
 * Dónde está una posición. Si la misión tiene algo ahí, en la subzona que dice; un interior no
 * dice su mundo, y lo da la posición. Si no tiene nada, en la subzona que tiene esa posición: la
 * misma posición existe en varios mundos, así que manda el que nombra el paso («en la dimensión de
 * Xelorium») y, si no, el de la parada anterior.
 */
function placeOf(
  at: RouteStep,
  spots: RouteSpot[],
  quest: RouteSpot[],
  subAreas: RouteSubArea[],
  before: Place | undefined,
): Place {
  const byId = new Map(subAreas.map((subArea) => [subArea.dofusId, subArea]))
  const said = spots.flatMap(({ subAreaId }) => byId.get(subAreaId ?? NaN) ?? [])[0]
  if (said?.worldId != null) return { world: said.worldId, subArea: said }

  const key = positionKey(at)
  const here = subAreas.filter((subArea) => positionsOf(subArea).includes(key))
  const worlds = new Set(here.map((subArea) => subArea.worldId))
  const last = before?.world ?? MAIN_WORLD
  const world =
    [...worldsNamedIn(at.text), last, MAIN_WORLD].find((id) => worlds.has(id)) ??
    here.find((subArea) => subArea.worldId != null)?.worldId ??
    last
  const named = new Set(quest.map((spot) => spot.subAreaId))
  const [best] = here
    .filter((subArea) => subArea.worldId === world)
    .sort(
      (a, b) =>
        Number(named.has(b.dofusId)) - Number(named.has(a.dofusId)) ||
        positionsOf(b).length - positionsOf(a).length,
    )
  const subArea = said ?? best
  return { world, ...(subArea && { subArea }) }
}

/**
 * Las paradas de la guía, una por cada posición de routeSteps, o null si no pasa por dos sitios. En
 * cada una está el personaje que nombra el paso (muchos objetivos del juego son un texto suelto y no
 * dicen a quién buscar) o, si no nombra a ninguno, el siguiente que la misión pone ahí. Dos pasos seguidos en el mismo sitio y con el mismo personaje
 * son una sola parada.
 */
export function guideRoute({
  steps,
  quest,
  npcs,
  subAreas,
}: {
  steps: RouteStep[]
  quest: Maybe<RouteQuest>
  npcs: RouteNpc[]
  subAreas: RouteSubArea[]
}): RouteStop[] | null {
  if (!hasRoute(steps)) return null
  const all = questSpots(quest)
  const npcById = new Map(npcs.map((npc) => [npc.dofusId, npc]))
  const npcByName = npcsByName(npcs, all, subAreas)
  const stops: RouteStop[] = []
  let before: Place | undefined
  // Hasta qué objetivo se ha llegado: la guía sigue el orden de la misión.
  let reached = 0

  for (const at of steps) {
    const { step, x, y, text } = at
    const spots = all.filter((spot) => sameSpot(spot, { x, y }))
    const waiting = spots.flatMap((spot) => {
      const npc = npcById.get(spot.npcId ?? NaN)
      return npc ? [{ npc, spot, order: all.indexOf(spot) }] : []
    })
    const said = fold(text)
    const named =
      waiting.find(({ npc }) => said.includes(fold(npc.name)))?.npc ??
      namedNpc(text, { x, y }, npcByName)
    const likely = waiting.filter(({ npc }) => maybeSaid(text, npc))
    const turn = named
      ? waiting.find(({ npc }) => npc === named)
      : (likely.find(({ order }) => order >= reached) ?? likely[0])
    if (turn) reached = Math.max(reached, turn.order + 1)
    const npc = named ?? turn?.npc

    const place = placeOf(at, turn ? [turn.spot, ...spots] : spots, all, subAreas, before)
    before = place
    const last = stops.at(-1)
    if (last && sameSpot(last, { x, y }) && last.world === place.world) {
      if (last.npc === npc?.name) continue
    }
    const scene = npc?.image ? undefined : place.subArea?.background
    stops.push({
      step,
      x,
      y,
      world: place.world,
      ...(place.subArea && { place: place.subArea.name, subAreaId: place.subArea.dofusId }),
      ...(npc && { npc: npc.name }),
      ...(npc?.image && { image: npc.image }),
      ...(scene && { scene }),
    })
  }
  return stops
}
