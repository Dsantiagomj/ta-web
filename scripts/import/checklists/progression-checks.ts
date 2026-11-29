// Lo que impide importar la checklist de progresión, antes de escribir nada: un paso sin
// ninguna misión (la página diría «Este paso no tiene misiones en DofusDB»), prerrequisitos
// (la ruta empieza en el nivel 1), una parada del texto que no casa con un objetivo, un
// «Cierra el N» que no cierra nada del N, una misión parada que ningún paso posterior termina y
// una referencia a otro paso («X» (paso N)) que no lleva lo que dice.
import type { ProgressionStep } from './progression'
import type { AnchorResult } from './progression-anchors'
import type { NewChecklistDraft } from './to-checklist'

const pad = (n: number) => String(n).padStart(3, '0')

export function progressionProblems(draft: NewChecklistDraft, anchors: AnchorResult): string[] {
  const problems: string[] = []
  draft.steps.forEach((step, index) => {
    if (step.quests.length === 0) problems.push(`El paso ${index + 1} no tiene ninguna misión.`)
  })
  const { groups, notes, needs } = draft.prerequisites
  if (groups.length + notes.length + needs.length > 0) {
    problems.push('La checklist lleva prerrequisitos: cada requisito va en el paso que lo pide.')
  }
  const { unresolvedStops, closesNothing, unfinished } = anchors.report
  for (const { step, quest, target } of unresolvedStops) {
    problems.push(
      `Paso ${step}: «hasta ${target}» no casa con ningún objetivo ${quest === null ? 'de una misión del paso' : `de la misión ${quest}`}.`,
    )
  }
  for (const { step, closes } of closesNothing) {
    problems.push(
      `Paso ${step}: «Cierra el ${pad(closes)}» no cierra nada que el ${pad(closes)} deje a medias.`,
    )
  }
  for (const { step, quest } of unfinished) {
    problems.push(`Paso ${step}: la misión ${quest} se para y ningún paso posterior la termina.`)
  }
  return problems
}

/**
 * Las referencias del texto a lo que hace otro paso: «X» (paso N), «X» (N) y «Cierra el N («X»)»
 * piden que el paso N lleve la misión X (una fila suya, también de solo tomarla o genérica).
 * `quests` da la misión de cada nombre que casa con una sola; lo que no es una misión no se mira.
 */
export function referenceProblems(
  steps: ProgressionStep[],
  anchors: AnchorResult,
  quests: Map<string, number>,
): string[] {
  const problems: string[] = []
  const pattern = /«([^«»]+)»,? \((?:paso )?(\d{3})\)|[Cc]ierra el (\d{3}) \(«([^«»]+)»\)/g
  for (const step of steps) {
    for (const match of step.text.matchAll(pattern)) {
      const name = match[1] ?? match[4]
      const n = Number(match[2] ?? match[3])
      const said = match[1] ? `«${name}» (paso ${match[2]})` : `«Cierra el ${match[3]} («${name}»)»`
      if (!steps.some((other) => other.n === n)) {
        problems.push(`Paso ${step.n}: ${said}, pero no hay paso ${pad(n)}.`)
        continue
      }
      const quest = quests.get(name)
      if (quest === undefined) continue
      const rows = anchors.steps.get(n)?.quests ?? []
      if (!rows.some((row) => row.quest === quest || row.alternatives?.includes(quest))) {
        problems.push(`Paso ${step.n}: ${said}, pero el ${pad(n)} no lleva esa misión.`)
      }
    }
  }
  return problems
}
