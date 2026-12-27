// «Necesitarás» de cada paso de la checklist de progresión, de los objetivos de DofusDB de las
// misiones que hace el paso (progression-anchors.ts da qué objetivos de cada una): lo que se
// entrega (se suma), lo que se enseña (se queda: cuenta una vez, la cantidad mayor), las almas
// que se llevan (su objeto «Alma capturada: …») y, donde se termina la misión, lo que DofusDB
// resume además en need.items (lo que se fabrica para ella). Los objetos de misión no van: se
// consiguen dentro de la misión. Tampoco lo que no es un objeto del inventario (seguidores,
// bendiciones): la misión lo da o lo pone, no se junta. Cada objeto sale una vez por paso, con las misiones
// que lo piden. Una fila genérica («Misión de clase», «Recolección en…») no lleva: cada una de sus
// misiones pide otra cosa. Sin Payload: lo prueba tests/unit.
import { isGathered, needCategory } from '../../../src/lib/checklists/need-category'

import type { AnchoredStep } from './progression-anchors'
import type { GameData } from './progression-game'
import type { NeedDraft } from './to-checklist'

/**
 * Más almas que esto en una misión (las de «La eterna cosecha», el Ocre) van en una sola fila con
 * su texto: su lista entera es la checklist de almas.
 */
export const MANY_SOULS = 20

interface Tally {
  item: number
  /** Lo que se entrega, sumado, y lo que solo se enseña, la mayor cantidad. */
  given: number
  shown: number
  optionalOnly: boolean
  quests: number[]
}

export function stepNeeds(spans: AnchoredStep['spans'], game: GameData): NeedDraft[] {
  const tallies = new Map<number, Tally>()
  const tally = (item: number, quest: number, optional: boolean) => {
    let entry = tallies.get(item)
    if (!entry) {
      entry = { item, given: 0, shown: 0, optionalOnly: true, quests: [] }
      tallies.set(item, entry)
    }
    if (!optional) entry.optionalOnly = false
    if (!entry.quests.includes(quest)) entry.quests.push(quest)
    return entry
  }
  const usable = (item: number) => {
    const found = game.items.get(item)
    return found !== undefined && isGathered(found)
  }

  const labels: NeedDraft[] = []
  for (const { quest: id, from, to, kind } of spans) {
    const quest = game.quests.get(id)
    if (!quest) continue
    const optional = kind === 'optional'
    const end = to ?? quest.objectives.length
    const asked = new Set<number>()
    const souls = quest.objectives.filter(
      (objective, index) =>
        index >= from &&
        index < end &&
        objective.kind === 'bring' &&
        objective.itemId == null &&
        objective.monsterId != null,
    ).length
    const manySouls = souls > MANY_SOULS
    if (manySouls) {
      const name = `Las ${souls} almas de «${quest.name}»`
      labels.push({
        item: `x:${name}`,
        name,
        quantity: souls,
        note: null,
        category: 'souls',
        countsInTotal: !optional,
        quests: [id],
      })
    }
    quest.objectives.forEach((objective, index) => {
      if (objective.itemId != null) asked.add(objective.itemId)
      if (index < from || index >= end) return
      if (objective.kind !== 'bring' && objective.kind !== 'show') return
      const quantity = objective.quantity ?? 1
      // Llevar un alma: el objeto «Alma capturada» de su monstruo.
      if (objective.itemId == null && objective.monsterId != null) {
        if (manySouls) return
        const soul = game.souls.get(objective.monsterId)
        if (soul !== undefined) tally(soul, id, optional).given += quantity
        return
      }
      if (objective.itemId == null || !usable(objective.itemId)) return
      const entry = tally(objective.itemId, id, optional)
      if (objective.kind === 'show') entry.shown = Math.max(entry.shown, quantity)
      else entry.given += quantity
    })
    // Donde se termina: lo que DofusDB pide además de lo que se entrega (lo que se fabrica).
    if (to === null) {
      for (const { item, quantity } of quest.needs) {
        if (asked.has(item) || !usable(item)) continue
        tally(item, id, optional).given += quantity
      }
    }
  }

  const rows = [...tallies.values()].map((entry): NeedDraft => {
    const item = game.items.get(entry.item)!
    const reusable = entry.given === 0
    return {
      item: String(entry.item),
      name: item.name,
      quantity: reusable ? entry.shown : Math.max(entry.given, entry.shown),
      note: null,
      category: needCategory(item),
      countsInTotal: !entry.optionalOnly,
      ...(reusable && { reusable: true as const }),
      quests: entry.quests,
    }
  })
  return [...rows, ...labels]
}
