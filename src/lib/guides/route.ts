// La ruta de la misión (DESIGN.md, Quest route): por dónde pasa una guía, parada a parada. Código
// puro: las posiciones salen del texto de Torre, y quién te espera y en qué mapa está, de los
// objetivos que el juego da para la misión. Lo lee de Payload ./route-read.ts.
import type { ImageAsset } from '@/components/ui/types'
import { fold } from '@/lib/text/fold'

import type { Coordinates } from './coordinates'
import type { GuideContent } from './page'
import { stepCoordinates, stepText } from './step-nav'

/** El Mundo de los Doce, el mapa grande del juego. */
export const MAIN_WORLD = 1

type Maybe<T> = T | null | undefined

/** Una parada de la ruta. */
export interface RouteStop extends Coordinates {
  /** El paso de la guía que lleva a ella, desde 0 (su ancla: stepAnchor). */
  step: number
  /** El mapa del mundo en el que está; 1 es el Mundo de los Doce. */
  world: number
  /** La subzona: «Pueblo de Pandala». */
  place?: string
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

/** Los pasos con posición: la del panel y, si no, la primera que nombra el paso. */
export function routeSteps(content: GuideContent): RouteStep[] {
  return content.steps.flatMap((step, index) => {
    const at = stepCoordinates(step)
    return at ? [{ step: index, x: at.x, y: at.y, text: stepText(step) }] : []
  })
}

/** Si la guía pasa por más de una posición: sin eso no hay ruta que enseñar. */
export const hasRoute = (steps: RouteStep[]) => new Set(steps.map(positionKey)).size > 1

/** Los sitios de la misión en su orden: primero donde empieza y luego cada objetivo. */
export const questSpots = (quest: Maybe<RouteQuest>): RouteSpot[] => [
  ...(quest?.startPositions ?? []),
  ...(quest?.stages ?? []).flatMap((stage) => stage.objectives ?? []),
]

export const sameSpot = (spot: RouteSpot, at: Coordinates) => spot.x === at.x && spot.y === at.y

interface Place {
  world: number
  subArea?: RouteSubArea
}

/**
 * Dónde está una posición. Si la misión tiene algo ahí, en la subzona que dice; un interior no
 * dice su mundo, y lo da la posición. Si no tiene nada, en la subzona que tiene esa posición: la
 * misma posición existe en varios mundos, así que manda el de la parada anterior.
 */
function placeOf(
  at: Coordinates,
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
    [last, MAIN_WORLD].find((id) => worlds.has(id)) ??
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
 * Las paradas de la guía, una por paso con posición, o null si no pasa por dos sitios. En cada
 * una está el personaje que la misión pone en esa posición: el que nombra el paso o, si no nombra
 * a ninguno, el siguiente que toca. Dos pasos seguidos en el mismo sitio y con el mismo personaje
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
  const stops: RouteStop[] = []
  let before: Place | undefined
  // Hasta qué objetivo se ha llegado: la guía sigue el orden de la misión.
  let reached = 0

  for (const { step, x, y, text } of steps) {
    const spots = all.filter((spot) => sameSpot(spot, { x, y }))
    const waiting = spots.flatMap((spot) => {
      const npc = npcById.get(spot.npcId ?? NaN)
      return npc ? [{ npc, spot, order: all.indexOf(spot) }] : []
    })
    const said = fold(text)
    const who =
      waiting.find(({ npc }) => said.includes(fold(npc.name))) ??
      waiting.find(({ order }) => order >= reached) ??
      waiting[0]
    if (who) reached = Math.max(reached, who.order + 1)

    const place = placeOf({ x, y }, who ? [who.spot, ...spots] : spots, all, subAreas, before)
    before = place
    const last = stops.at(-1)
    if (last && sameSpot(last, { x, y }) && last.world === place.world) {
      if (last.npc === who?.npc.name) continue
    }
    const scene = who?.npc.image ? undefined : place.subArea?.background
    stops.push({
      step,
      x,
      y,
      world: place.world,
      ...(place.subArea && { place: place.subArea.name }),
      ...(who && { npc: who.npc.name }),
      ...(who?.npc.image && { image: who.npc.image }),
      ...(scene && { scene }),
    })
  }
  return stops
}
