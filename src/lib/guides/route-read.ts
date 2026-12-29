// Lo que lee de Payload la ruta de la misión (./route.ts): las subzonas y los personajes de sus
// paradas, de una vez cada cosa. Va dentro de la caché de la guía, así que no cuesta por visita.
import type { Payload } from 'payload'

import { corrected, hiddenByTorre } from '@/lib/game-data/correction'
import { mediaImageAsset } from '@/lib/media/image-asset'
import { VISITOR } from '@/lib/site/read-access'
import type { Npc, QuestGuide, Subarea } from '@/payload-types'

import { guideContent } from './page'
import {
  guideRoute,
  hasRoute,
  namesIn,
  questSpots,
  routeSteps,
  sameSpot,
  type RouteNpc,
  type RouteSubArea,
} from './route'

const ids = (values: (number | null | undefined)[]) => [
  ...new Set(values.flatMap((value) => value ?? [])),
]

/** El personaje con lo que Torre corrigió; el que ocultó no sale. */
function routeNpc(doc: Npc): RouteNpc[] {
  if (hiddenByTorre(doc)) return []
  const shown = corrected(doc)
  const name = shown.name?.trim()
  const image = mediaImageAsset(shown.renderRight)
  return name ? [{ dofusId: doc.dofusId, name, ...(image && { image }) }] : []
}

function routeSubArea(doc: Subarea): RouteSubArea {
  const background = mediaImageAsset(doc.background)
  const { dofusId, name, worldId, positions } = doc
  return { dofusId, name, worldId, positions, ...(background && { background }) }
}

/** Las paradas de una guía, o null si no pasa por dos posiciones. */
export async function readGuideRoute(payload: Payload, guide: QuestGuide) {
  const quest = typeof guide.quest === 'object' ? guide.quest : null
  const steps = routeSteps(guideContent(guide), quest)
  if (!hasRoute(steps)) return null
  const spots = questSpots(quest)
  const here = spots.filter((spot) => steps.some((step) => sameSpot(spot, step)))

  const [npcs, subAreas] = await Promise.all([
    payload.find({
      collection: 'npcs',
      where: {
        or: [
          { dofusId: { in: ids(here.map((spot) => spot.npcId)) } },
          {
            name: {
              in: [...new Set(steps.flatMap(({ text }) => namesIn(text)).map(({ name }) => name))],
            },
          },
        ],
      },
      select: { dofusId: true, name: true, renderRight: true, correction: true },
      depth: 1,
      pagination: false,
      ...VISITOR,
    }),
    payload.find({
      collection: 'subareas',
      where: {
        or: [
          { dofusId: { in: ids(here.map((spot) => spot.subAreaId)) } },
          // «4,-19» también casa con «14,-19»: guideRoute mira la posición entera.
          ...steps.map(({ x, y }) => ({ positions: { contains: `${x},${y}` } })),
        ],
      },
      select: { dofusId: true, name: true, worldId: true, positions: true, background: true },
      depth: 1,
      pagination: false,
      ...VISITOR,
    }),
  ])
  return guideRoute({
    steps,
    quest,
    npcs: npcs.docs.flatMap((doc) => routeNpc(doc as Npc)),
    subAreas: subAreas.docs.map((doc) => routeSubArea(doc as Subarea)),
  })
}
