// Lo que piden las guías de las misiones de un paso, para enseñarlo en el panel
// (src/endpoints/step-guide-needs.ts): lo mismo que la página junta (read-guide-needs.ts), por
// misión y con el nombre que ve quien la lee.
import type { Payload } from 'payload'

import { corrected } from '@/lib/game-data/correction'
import { VISITOR } from '@/lib/site/read-access'

import { readGuideNeeds } from './read-guide-needs'

export interface StepGuideNeeds {
  /** El ID de Payload de la misión. */
  quest: number
  name: string
  /** Null: la misión no tiene guía publicada. */
  items: { name: string; quantity: number; held: boolean }[] | null
}

/** Las misiones que existen, en el orden pedido. */
export async function readStepGuideNeeds(
  payload: Payload,
  questIds: number[],
): Promise<StepGuideNeeds[]> {
  const [{ docs }, needs] = await Promise.all([
    payload.find({
      collection: 'quests',
      where: { id: { in: questIds } },
      select: { name: true, correction: true },
      depth: 0,
      pagination: false,
      ...VISITOR,
    }),
    readGuideNeeds(payload, questIds),
  ])
  const quests = new Map(docs.map((quest) => [quest.id, corrected(quest).name]))
  return questIds.flatMap((quest) => {
    const name = quests.get(quest)
    if (!name) return []
    const items = needs.get(quest)?.map(({ item, quantity, held }) => ({
      name: corrected(item).name ?? '',
      quantity,
      held,
    }))
    return [{ quest, name, items: items ?? null }]
  })
}
