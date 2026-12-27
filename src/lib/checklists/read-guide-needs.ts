// Lo que piden las guías publicadas de las misiones de una checklist, contado como «Necesitarás en
// total» cuenta cada guía sola (guideItemNeeds): lo que juntan los pasos (guide-needs.ts).
import type { Payload } from 'payload'

import {
  broughtItems,
  guideItemNeeds,
  noteLabels,
  shownItems,
  type GuideRef,
} from '@/lib/achievements/page'
import { readNoteItems } from '@/lib/achievements/queries'
import { VISITOR } from '@/lib/site/read-access'
import type { Item } from '@/payload-types'

import type { QuestNeed } from './guide-needs'
import { isGathered } from './need-category'
import { relationId } from './relations'

/** Lo que la página pinta de un objeto y lo que dice en qué grupo va. */
type NeedDoc = Pick<
  Item,
  'id' | 'dofusId' | 'name' | 'image' | 'typeId' | 'superTypeId' | 'correction'
>

/** Los objetos que pide la guía de cada misión, por el ID de Payload de la misión. */
export async function readGuideNeeds(
  payload: Payload,
  questIds: number[],
): Promise<Map<number, QuestNeed<NeedDoc>[]>> {
  if (!questIds.length) return new Map()
  const [guides, quests] = await Promise.all([
    payload.find({
      collection: 'quest-guides',
      where: { quest: { in: questIds } },
      select: { slug: true, quest: true, summary: { needs: true } },
      populate: {
        quests: { dofusId: true },
        dungeons: { name: true },
        items: {
          dofusId: true,
          name: true,
          typeId: true,
          superTypeId: true,
          image: true,
          correction: true,
        },
      },
      depth: 2,
      pagination: false,
      ...VISITOR,
    }),
    payload.find({
      collection: 'quests',
      where: { id: { in: questIds } },
      select: { stages: { objectives: { kind: true, itemId: true } } },
      depth: 0,
      pagination: false,
      ...VISITOR,
    }),
  ])
  const refs = guides.docs.flatMap((guide): GuideRef[] => {
    const questId = relationId(guide.quest)
    return questId === null
      ? []
      : [{ questId, slug: guide.slug, needs: (guide.summary?.needs ?? null) as GuideRef['needs'] }]
  })
  const noteItems = await readNoteItems(payload, noteLabels(refs))

  const docs = new Map<number, NeedDoc>()
  for (const item of noteItems.values()) docs.set(item.id, item as NeedDoc)
  for (const guide of guides.docs) {
    for (const { item } of guide.summary?.needs?.items ?? []) {
      if (item && typeof item === 'object') docs.set(item.id, item)
    }
  }
  const stagesOf = new Map(quests.docs.map((quest) => [quest.id, quest.stages]))

  return new Map(
    refs.map((ref) => {
      const stages = stagesOf.get(ref.questId)
      // Lo que solo se enseña no se gasta, sea del tipo que sea: la piedra de alma, una flauta.
      const onlyShown = new Set(shownItems(stages))
      const needs = guideItemNeeds(ref, noteItems, new Set(broughtItems(stages)))
      return [
        ref.questId,
        needs.flatMap((need) => {
          const item = docs.get(need.id)
          if (!item || !isGathered(item)) return []
          const held = need.held || onlyShown.has(item.dofusId)
          return [{ itemId: need.id, item, quantity: need.quantity ?? 1, held }]
        }),
      ]
    }),
  )
}
