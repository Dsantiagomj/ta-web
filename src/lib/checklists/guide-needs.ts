// «Necesitarás» de los pasos sale de las guías de sus misiones: la guía es la única que dice qué
// pide cada misión y cuánto. En el paso solo se guardan las excepciones de Torre, y aquí se
// juntan las dos cosas en filas con la forma de siempre, así que todo lo que lee los pasos (la
// página, los totales, el progreso, los carteles) sigue igual. Código puro, sin Payload.
//
// - Lo que pide una misión va en el primer paso que la hace (no en el que solo la acepta). Si antes
//   sale como opcional, también allí, sin contar en el total.
// - La llave de una mazmorra va en el último paso que la hace, que es donde se vence, y es una sola
//   aunque la pidan varias misiones del paso.
// - Una fila guardada con un objeto manda sobre lo que piden de él sus misiones: sale en el paso
//   donde está guardada y no se repite en el de la misión. Sin cantidad, lleva la de las guías.
// - Con «No mostrar», esa petición no sale en ningún paso.
// - Una fila guardada que ninguna guía pide se añade tal cual.
import { needCategory, type ItemKind } from './need-category'
import { relationId } from './relations'

import type { Checklist } from '@/payload-types'

type Step = NonNullable<Checklist['steps']>[number]
type Need = NonNullable<Step['needs']>[number]

/** Lo que la guía de una misión pide de un objeto; `held`: basta con tenerlo, no se gasta. */
export interface QuestNeed<Item extends ItemKind = ItemKind> {
  itemId: number
  item: Item
  quantity: number
  held: boolean
}

/** Las misiones de un paso que piden sus objetos en él: no las que solo se aceptan. */
const doneQuests = (step: Step) =>
  (step.quests ?? []).flatMap((row) => {
    const id = relationId(row.quest)
    // Una fila que vale por varias misiones («Misión de clase») no lleva: cada una pide otra cosa.
    if (id === null || row.kind === 'take' || row.alternatives?.length) return []
    return [{ id, optional: row.kind === 'optional' }]
  })

const withoutKind = ({ typeId: _type, superTypeId: _superType, ...item }: ItemKind) => item

const claimKey = (item: number, quest: number) => `${item}#${quest}`

/** El tipo del juego de las llaves de mazmorra. */
const KEY_TYPE = 84
const isKey = (ask: QuestNeed) => ask.item.typeId === KEY_TYPE

/** Cuánto suman varias misiones: lo que no se gasta con cada una se lleva una sola vez. */
const total = (asks: QuestNeed[]) =>
  asks.every((ask) => ask.held || isKey(ask))
    ? Math.max(...asks.map((ask) => ask.quantity))
    : asks.reduce((sum, ask) => sum + ask.quantity, 0)

/** En qué pasos sale lo que pide cada misión: los suyos, el primero obligatorio y el último. */
function questSteps(quests: { id: number; optional: boolean }[][]) {
  const places = new Map<number, { first: number; main?: number; last: number }>()
  quests.forEach((rows, n) => {
    for (const { id, optional } of rows) {
      const place = places.get(id) ?? { first: n, last: n }
      places.set(id, place)
      place.last = n
      if (!optional) place.main ??= n
    }
  })
  return places
}

/**
 * Las filas de las guías y las guardadas de un paso. Un objeto sale una vez: una fila guardada del
 * mismo, sin otras opciones ni apartado (que tienen su propia marca), se suma a la de las guías.
 */
function mergeRows(fromGuides: Need[], saved: Need[]): Need[] {
  const rows = [...fromGuides]
  for (const need of saved) {
    const item = relationId(need.item)
    const at = rows.findIndex(
      (row, n) =>
        n < fromGuides.length &&
        item !== null &&
        relationId(row.item) === item &&
        !need.alternatives?.length &&
        !need.group &&
        (row.countsInTotal === false) === (need.countsInTotal === false),
    )
    if (at < 0) {
      rows.push(need)
      continue
    }
    const row = rows[at]
    const [a, b] = [row.quantity ?? 1, need.quantity ?? 1]
    const kept = Boolean(row.reusable && need.reusable)
    rows[at] = {
      ...row,
      quantity: kept ? Math.max(a, b) : a + b,
      reusable: kept || undefined,
      ...(need.note && { note: need.note }),
      quests: [...(row.quests ?? []), ...(need.quests ?? [])],
    }
  }
  return rows
}

/** Las filas de «Necesitarás» de cada paso, en su orden: lo de las guías y las excepciones. */
export function stepsWithGuideNeeds(
  steps: Step[],
  needsOf: ReadonlyMap<number, QuestNeed[]>,
): Step[] {
  const quests = steps.map(doneQuests)
  const askedBy = (item: number, ids: number[]) =>
    ids.flatMap((id) => (needsOf.get(id) ?? []).filter((ask) => ask.itemId === item))

  // Lo que ya dice una fila guardada, en cualquier paso: sus misiones o, sin ellas, las del paso.
  const claimed = new Set<string>()
  const questsOf = (need: Need, n: number) => {
    const own = (need.quests ?? []).flatMap((quest) => relationId(quest) ?? [])
    return own.length ? own : quests[n].map(({ id }) => id)
  }
  steps.forEach((step, n) => {
    for (const need of step.needs ?? []) {
      for (const option of [need, ...(need.alternatives ?? [])]) {
        const item = relationId(option.item)
        if (item === null) continue
        for (const quest of questsOf(need, n)) claimed.add(claimKey(item, quest))
      }
    }
  })

  const places = questSteps(quests)
  return steps.map((step, n) => {
    const rows = new Map<number, { asks: QuestNeed[]; quests: number[]; optional: boolean }>()
    for (const { id, optional } of quests[n]) {
      const { first, main, last } = places.get(id)!
      for (const ask of needsOf.get(id) ?? []) {
        if (isKey(ask) ? n !== last : n !== first && n !== main) continue
        if (claimed.has(claimKey(ask.itemId, id))) continue
        const row = rows.get(ask.itemId) ?? { asks: [], quests: [], optional: true }
        rows.set(ask.itemId, row)
        row.asks.push(ask)
        row.quests.push(id)
        if (!optional) row.optional = false
      }
    }
    const fromGuides = [...rows.values()].map(({ asks, quests: ids, optional }): Need => ({
      // Sin su tipo: solo dice en qué grupo va, y la página se guarda en una caché con tope.
      item: withoutKind(asks[0].item) as Need['item'],
      quantity: total(asks),
      category: needCategory(asks[0].item),
      countsInTotal: !optional,
      ...(asks.every((ask) => ask.held) && { reusable: true }),
      quests: ids,
    }))
    const saved = (step.needs ?? []).flatMap((need): Need[] => {
      if (need.hidden) return []
      if (need.quantity != null) return [need]
      const item = relationId(need.item)
      const asks = item === null ? [] : askedBy(item, questsOf(need, n))
      return [{ ...need, quantity: asks.length ? total(asks) : 1 }]
    })
    return { ...step, needs: mergeRows(fromGuides, saved) }
  })
}
