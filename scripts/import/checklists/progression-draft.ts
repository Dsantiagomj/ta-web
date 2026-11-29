// La checklist de progresión como borrador para load.ts: la ficha y los pasos con lo que ancla
// cada uno (progression-anchors.ts: misiones, paradas y logros), lo que necesita
// (progression-needs.ts) y lo que enlaza su texto (progression-links.ts: jefes y PNJ). load.ts lo
// resuelve contra la base igual que las checklists portadas. No lleva prerrequisitos: la ruta
// empieza en el nivel 1 y cada requisito va en el paso que lo pide.
import type { ChecklistCatalogEntry } from './catalog'
import type { ProgressionDoc } from './progression'
import { sentencesOf, type AnchorResult, type AnchoredStop } from './progression-anchors'
import type { GameData } from './progression-game'
import type { LinkReport } from './progression-links'
import { stepNeeds } from './progression-needs'
import type { NewChecklistDraft, SegmentDraft } from './to-checklist'

export const PROGRESSION_SLUG = 'checklist-progresion'
/** Después de las cinco del hub antiguo (catalog.ts). Luego el orden es de Torre. */
export const PROGRESSION_ORDER = 6

/** Su ficha, como las del catálogo: sin enlace a Squarespace, que no la tuvo nunca. */
export function progressionEntry(doc: ProgressionDoc): ChecklistCatalogEntry {
  return {
    id: 'progresion',
    slug: PROGRESSION_SLUG,
    name: doc.name,
    description: doc.description,
    order: PROGRESSION_ORDER,
    legacyHref: '',
    ported: true,
  }
}

/**
 * El texto del paso en tramos: la frase que dice dónde parar es un «Detente aquí» con sus
 * misiones; el resto, texto tal cual. Juntos dan el texto entero, en su orden.
 */
export function stepSegments(
  text: string,
  stops: AnchoredStop[],
  questName: (quest: number) => string,
): SegmentDraft[] {
  const sentences = sentencesOf(text)
  const bySentence = new Map<number, AnchoredStop[]>()
  for (const stop of stops) {
    let index = sentences.findIndex((sentence) => sentence.text === stop.text)
    if (index < 0) {
      const name = `«${questName(stop.quest)}»`
      index = Math.max(
        0,
        sentences.findIndex((sentence) => sentence.text.includes(name)),
      )
    }
    bySentence.set(index, [...(bySentence.get(index) ?? []), stop])
  }
  const segments: SegmentDraft[] = []
  let plain: string[] = []
  const flush = () => {
    if (plain.length > 0) segments.push({ kind: 'plain', text: plain.join(' ') })
    plain = []
  }
  sentences.forEach((sentence, index) => {
    const here = bySentence.get(index)
    if (!here) {
      plain.push(sentence.text)
      return
    }
    flush()
    const point = (stop: AnchoredStop) => ({
      quest: stop.quest,
      stopObjective: stop.objective,
      ...(stop.later && { later: true as const }),
    })
    const [first, ...more] = here
    segments.push({
      kind: 'stop',
      text: sentence.text,
      ...point(first),
      ...(more.length > 0 && { more: more.map(point) }),
    })
  })
  flush()
  return segments
}

export interface ProgressionDraftInput {
  doc: ProgressionDoc
  links: LinkReport
  anchors: AnchorResult
  /** La clave estable de cada paso (su legacyNumber) por su número. */
  keys: Map<number, number>
  game: GameData
}

export function toProgressionDraft({
  doc,
  links,
  anchors,
  keys,
  game,
}: ProgressionDraftInput): NewChecklistDraft {
  const entry = progressionEntry(doc)
  const key = (n: number) => {
    const found = keys.get(n)
    if (found === undefined) throw new Error(`El paso ${n} no tiene clave en la numeración`)
    return found
  }
  const questName = (quest: number) => game.quests.get(quest)?.name ?? ''
  return {
    slug: entry.slug,
    name: entry.name,
    description: entry.description,
    order: entry.order,
    legacyHref: entry.legacyHref,
    prerequisites: { intro: '', groups: [], notes: [], needs: [] },
    steps: doc.steps.map((step) => {
      const linked = links.links.get(step.n)
      const anchored = anchors.steps.get(step.n) ?? {
        quests: [],
        stops: [],
        achievements: [],
        spans: [],
      }
      return {
        // La clave estable del paso: al repetir la importación conserva su stepId (load.ts)
        // aunque se renumere o Torre haya añadido o movido otros.
        legacyNumber: key(step.n),
        segments: stepSegments(step.text, anchored.stops, questName),
        note: null,
        achievements: anchored.achievements.map(({ achievement, mode, on }) => ({
          achievement,
          mode,
          on,
        })),
        quests: anchored.quests.map(({ quest, kind, label, alternatives }) => ({
          quest,
          kind,
          note: null,
          optionalDoneBy: null,
          ...(label && { label, alternatives: alternatives ?? [] }),
        })),
        needs: stepNeeds(anchored.spans, game),
        // Los pasos que cierra van por su clave: load.ts los resuelve por legacyNumber.
        closes: step.closes.map(key),
        updates: [],
        figure: linked?.npc ? { npc: linked.npc, art: null, role: '' } : null,
        bosses: linked?.bosses ?? [],
        icon: null,
        banner: null,
        zone: step.zone,
        dofus: step.dofus,
        ...(step.section && { section: step.section }),
      }
    }),
    completedBy: [],
  }
}
