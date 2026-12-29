// El porcentaje de cada tarjeta del índice /checklists, con el mismo motor que la página de la
// checklist (./progress/engine.ts y ./progress/souls.ts). El índice manda al navegador lo justo
// de cada checklist para calcularlo: de una de pasos, sus pasos con sus misiones, los pesos,
// los objetivos, los prerrequisitos entre sus misiones, las filas genéricas y lo que el juego
// termina solo; de una de almas, sus almas. Código puro: lo prueba tests/unit.
import type { ChecklistEntry } from './list'
import type { ChecklistIslandData } from './page'
import { apartView } from './progress/apart'
import { checklistModel, progressPct } from './progress/engine'
import { joinAll } from './progress/join'
import { soulsPct } from './progress/souls'
import type { Progress } from './progress/store'
import type { SoulsIslandData } from './souls'

type IslandQuestKind = ChecklistIslandData['steps'][number][2][number][1]

export interface StepsPosterModel {
  kind: 'steps'
  slug: string
  /** Su nombre, el del menú, para el diálogo de importar; sin él, el del slug (UX-14). */
  name?: string
  /** El huevo de su Dofus, para el diálogo de importar; sin él, la inicial. */
  egg?: string
  /** El ID de la checklist. */
  id: number
  /** [stepId, [[ID de DofusDB de la misión, tipo]]]. */
  steps: [string, [number, IslandQuestKind][]][]
  weights: ChecklistIslandData['weights']
  objectives: ChecklistIslandData['objectives']
  prereqs: ChecklistIslandData['prereqs']
  anyOf: ChecklistIslandData['anyOf']
  completedBy: ChecklistIslandData['completedBy']
}

export interface SoulsPosterModel {
  kind: 'souls'
  slug: string
  name?: string
  egg?: string
  souls: number[]
}

export type PosterProgressModel = StepsPosterModel | SoulsPosterModel

/** Lo que el índice manda de una checklist de pasos, sacado de lo que recibe su isla. */
export function stepsPosterModel(island: ChecklistIslandData): StepsPosterModel {
  return {
    kind: 'steps',
    slug: island.slug,
    id: island.checklistId,
    steps: island.steps.map(([stepId, , quests]) => [
      stepId,
      quests.map(([quest, kind]): [number, IslandQuestKind] => [quest, kind]),
    ]),
    weights: island.weights,
    objectives: island.objectives,
    prereqs: island.prereqs,
    anyOf: island.anyOf,
    completedBy: island.completedBy,
  }
}

/**
 * Los modelos con lo que el diálogo de importar enseña de su checklist, que no tiene los
 * carteles: su nombre, el del menú, y su huevo, el de su Dofus o, en la del rush, el primero de
 * su corona. Sin tarjeta, el modelo queda igual; sin huevo, sin `egg`.
 */
export function withCardData(
  models: readonly PosterProgressModel[],
  entries: readonly ChecklistEntry[],
): PosterProgressModel[] {
  const cards = new Map(entries.map((entry) => [entry.slug, entry]))
  return models.map((model) => {
    const card = cards.get(model.slug)
    if (!card) return model
    const egg = card.egg?.src ?? card.crown?.[0]?.egg.src
    return { ...model, name: card.name, ...(egg && { egg }) }
  })
}

/** Lo que el índice manda de una checklist de almas: sus almas. */
export const soulsPosterModel = (island: SoulsIslandData): SoulsPosterModel => ({
  kind: 'souls',
  slug: island.slug,
  souls: island.souls,
})

/**
 * El porcentaje de la checklist con el progreso del navegador, con un decimal: el que enseña su
 * página; sin Premium, solo con lo suyo (`until`, apart.ts). Con Premium cuenta ya lo que cada checklist
 * guardó aparte, que el diálogo de importar enseña antes de que se junte. Lo que el porcentaje no usa
 * (paradas, cierres, madres, nombres) va vacío.
 */
export function posterPct(
  progress: Progress,
  model: PosterProgressModel,
  until = Infinity,
): number {
  if (model.kind === 'souls') {
    return soulsPct(progress, {
      checklistId: 0,
      slug: model.slug,
      version: '',
      legacy: {},
      souls: model.souls,
    })
  }
  const island: ChecklistIslandData = {
    checklistId: model.id,
    slug: model.slug,
    version: '',
    steps: model.steps.map(([stepId, quests]) => [stepId, null, quests]),
    closes: [],
    prerequisites: [],
    compositeKeys: [],
    optionalDoneBy: [],
    anyOf: model.anyOf,
    completedBy: model.completedBy,
    legacy: {},
    weights: model.weights,
    objectives: model.objectives,
    prereqs: model.prereqs,
    parents: {},
    checklists: {},
    names: {},
    items: [],
    legacyIds: {},
  }
  const seen = until === Infinity ? joinAll(progress) : apartView(progress, model.id, until)
  return progressPct(seen, checklistModel(island))
}
