// Consultas de la página pública de la guía, por la API local y siempre con los permisos
// de quien mira (AGENTS.md, Payload rules): un visitante solo recibe lo publicado.

import type { Payload } from 'payload'

import type { ImageAsset } from '@/components/ui/types'
import { LINKED_PAGES } from '@/lib/site/linked-pages'
import { readAccess, VISITOR, type PreviewOptions } from '@/lib/site/read-access'
import { readZoneBackground } from '@/lib/zones/read'
import type { Npc, Quest, QuestGuide } from '@/payload-types'

import { type QuestGuideLink, startNpcId } from './page'
import { isGuideSlug } from './slug'

// La guía, su misión (1), lo que cuelga de la misión: objetos y misiones previas (2), y los
// iconos de esos objetos (3). Los monstruos de los combates (1) traen su imagen (2).
const GUIDE_DEPTH = 3

/** La guía de un slug, o null si no existe, no se puede ver o el slug no es de guía. */
export async function findGuideBySlug(
  payload: Payload,
  slug: string,
  { preview }: PreviewOptions = {},
): Promise<QuestGuide | null> {
  if (!isGuideSlug(slug)) return null
  const { docs } = await payload.find({
    collection: 'quest-guides',
    where: { slug: { equals: slug } },
    populate: LINKED_PAGES,
    depth: GUIDE_DEPTH,
    limit: 1,
    pagination: false,
    ...readAccess(preview),
  })
  return docs[0] ?? null
}

/** Las guías publicadas de estas misiones, para enlazar los prerrequisitos. */
export async function findPublishedGuideLinks(
  payload: Payload,
  questIds: number[],
): Promise<QuestGuideLink[]> {
  if (questIds.length === 0) return []
  const { docs } = await payload.find({
    collection: 'quest-guides',
    where: { quest: { in: questIds } },
    depth: 0,
    select: { slug: true, quest: true },
    pagination: false,
    ...VISITOR,
  })
  return docs.flatMap((doc) =>
    typeof doc.quest === 'number' ? [{ questId: doc.quest, slug: doc.slug }] : [],
  )
}

/** La misión siguiente del logro y su guía publicada (o null si no tiene). */
export interface NextQuest {
  quest: Quest
  guide: QuestGuide | null
  /** Quien la da y el paisaje de donde empieza: solo si hay guía que enseñar. */
  giver: Npc | null
  scene: ImageAsset | null
}

/**
 * La misión de la posición siguiente en el mismo logro (el orden de DofusDB, guardado en
 * cada misión) y su guía publicada, con las imágenes del cuerpo pobladas (depth 1). Sin
 * logro o sin misión siguiente, null. Con guía, trae también a quien la da y su paisaje.
 */
export async function findNextQuest(
  payload: Payload,
  achievement: { dofusId?: number | null; position?: number | null } | null | undefined,
): Promise<NextQuest | null> {
  if (achievement?.dofusId == null || achievement.position == null) return null
  const { docs } = await payload.find({
    collection: 'quests',
    where: {
      'achievement.dofusId': { equals: achievement.dofusId },
      'achievement.position': { equals: achievement.position + 1 },
    },
    depth: 0,
    limit: 1,
    pagination: false,
    ...VISITOR,
  })
  const quest = docs[0]
  if (!quest) return null
  const guides = await payload.find({
    collection: 'quest-guides',
    where: { quest: { equals: quest.id } },
    populate: LINKED_PAGES,
    depth: 1,
    limit: 1,
    pagination: false,
    ...VISITOR,
  })
  const guide = guides.docs[0] ?? null
  if (!guide) return { quest, guide, giver: null, scene: null }
  const [giver, scene] = await Promise.all([
    findQuestGiver(payload, startNpcId(quest)),
    readZoneBackground(payload, { override: guide.background, quest }),
  ])
  return { quest, guide, giver, scene }
}

/**
 * El PNJ que da la misión, por su ID de DofusDB, con sus renders poblados (depth 1). Son
 * datos públicos del juego; aun así, con los permisos de quien mira.
 */
export async function findQuestGiver(
  payload: Payload,
  npcDofusId: number | null | undefined,
): Promise<Npc | null> {
  if (npcDofusId == null) return null
  const { docs } = await payload.find({
    collection: 'npcs',
    where: { dofusId: { equals: npcDofusId } },
    depth: 1,
    limit: 1,
    pagination: false,
    ...VISITOR,
  })
  return docs[0] ?? null
}
