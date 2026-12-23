// Quién da cada misión de una checklist y dónde, y sus objetivos con sus coordenadas y su
// subzona: lo que cada paso enseña al lado de sus misiones (places.ts). En listas cortas en vez de
// objetos: son muchas misiones, y se guardan en caché aparte de la checklist.
import type { QuestObjectiveKind } from '@/lib/dofusdb/types'
import type { Quest } from '@/payload-types'

import { objectiveText, type ObjectiveNames } from './page'

/** [tipo, texto, x, y, subzona] */
export type ObjectiveDetail = [
  QuestObjectiveKind,
  string,
  number | null,
  number | null,
  string | null,
]

/** [PNJ que la da, x, y, objetivos] */
export type QuestDetail = [string | null, number | null, number | null, ObjectiveDetail[]]

export interface ChecklistDetails {
  /** Por ID de DofusDB de la misión. */
  q: Record<number, QuestDetail>
}

export type DetailsQuest = Pick<Quest, 'dofusId' | 'startPositions' | 'stages'>

/** `subareas`: el nombre de cada subzona por su ID de DofusDB (la colección subareas). */
export function checklistDetails(
  quests: DetailsQuest[],
  names: ObjectiveNames,
  subareas: Record<number, string>,
): ChecklistDetails {
  return {
    q: Object.fromEntries(
      quests.map((quest) => {
        const start =
          quest.startPositions?.find((position) => position.npcName) ?? quest.startPositions?.[0]
        const objectives = (quest.stages ?? []).flatMap((stage) =>
          (stage.objectives ?? []).map((objective): ObjectiveDetail => [
            objective.kind,
            objectiveText(objective.text, names),
            objective.x ?? null,
            objective.y ?? null,
            (objective.subAreaId != null && subareas[objective.subAreaId]) || null,
          ]),
        )
        return [
          quest.dofusId,
          [start?.npcName ?? null, start?.x ?? null, start?.y ?? null, objectives] as QuestDetail,
        ]
      }),
    ),
  }
}
