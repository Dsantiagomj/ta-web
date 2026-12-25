// Lo que guarda la caché de la página de una checklist (published.ts): lo que lee de Payload,
// con la misma forma, pero sin lo que la página no pinta. Next no guarda una entrada de
// unstable_cache de más de 2 MB (la deja pasar y sigue sirviendo la vieja), y la progresión del
// 1 al 200 llegaba a 2,9 MB, casi todo documentos de Media enteros repetidos en cada objeto,
// jefe, banner y PNJ. Código puro: se prueba con datos sueltos
// (tests/unit/checklist-compact.test.ts).
//
// - Media recortado y sin correcciones vacías, como toda lectura en caché
//   (src/lib/site/compact-value.ts).
// - importSnapshot es de la importación, no de la página.
// - De las misiones donde para un «Detente aquí», solo el tipo y el texto de sus objetivos.
// - Las misiones de una fila de Necesitarás, solo por su ID: la página no las pinta.
// - Los iconos de los logros que citan los prerrequisitos: Media recortado, como el resto.
import { compactValue } from '@/lib/site/compact-value'
import type { Checklist, Quest } from '@/payload-types'

import type { ChecklistData } from './page'
import { relationId } from './relations'

type ReadData = Omit<ChecklistData, 'siteUrl'>

type Need = { quests?: unknown[] | null }

const needQuestIds = <T extends Need>(needs: T[] | null | undefined) =>
  needs?.map((need) => (need.quests ? { ...need, quests: need.quests.map(relationId) } : need))

function compactChecklist(checklist: Checklist): Checklist {
  const { importSnapshot: _snapshot, ...rest } = checklist
  const lighter = {
    ...rest,
    ...(rest.steps && {
      steps: rest.steps.map((step) => ({ ...step, needs: needQuestIds(step.needs) })),
    }),
    ...(rest.prerequisites && {
      prerequisites: { ...rest.prerequisites, needs: needQuestIds(rest.prerequisites.needs) },
    }),
  }
  return compactValue(lighter)
}

type Stages = NonNullable<Quest['stages']>

function compactStops(stopQuests: ReadData['stopQuests']): ReadData['stopQuests'] {
  return Object.fromEntries(
    Object.entries(stopQuests).map(([id, { stages }]) => [
      id,
      {
        stages: (stages ?? []).map((stage) => ({
          objectives: (stage.objectives ?? []).map(({ kind, text }) => ({ kind, text })),
        })) as Stages,
      },
    ]),
  )
}

/** Lo leído para la página de una checklist, con lo que pinta y nada más. */
export function compactChecklistData<T extends ReadData>(data: T): T {
  return {
    ...data,
    checklist: compactChecklist(data.checklist),
    stopQuests: compactStops(data.stopQuests),
    ...(data.souls && { souls: compactValue(data.souls) }),
    ...(data.achievementIcons && {
      achievementIcons: compactValue(data.achievementIcons),
    }),
  }
}
