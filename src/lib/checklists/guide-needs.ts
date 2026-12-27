// «Necesitarás» de los pasos sale de las guías de sus misiones: la guía es la única que dice qué
// pide cada misión y cuánto. En el paso solo se guardan las excepciones de Torre, y aquí se
// juntan las dos cosas en filas con la forma de siempre, así que todo lo que lee los pasos (la
// página, los totales, el progreso, los carteles) sigue igual. Código puro, sin Payload.
//
// - Lo que pide una misión va en el primer paso que la hace (no en el que solo la acepta). Si antes
//   sale como opcional, también allí, sin contar en el total (`countedQuantity`, si comparte fila
//   con lo que sí cuenta).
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
type Need = NonNullable<Step['needs']>[number] & CountedNeed

/** Lo que cuenta en Objetos de una fila que junta misiones obligatorias y opcionales. */
export interface CountedNeed {
  countedQuantity?: number
}

/** Lo que la guía de una misión pide de un objeto; `held`: basta con tenerlo, no se gasta. */
export interface QuestNeed<Item extends ItemKind = ItemKind> {
  itemId: number
  item: Item
  quantity: number
  held: boolean
}

/** Las misiones de un paso que piden sus objetos en él: no las que solo se aceptan. */
function doneQuests(step: Step) {
  const done = new Map<number, boolean>()
  for (const row of step.quests ?? []) {
    const id = relationId(row.quest)
    // Una fila que vale por varias misiones («Misión de clase») no lleva: cada una pide otra cosa.
    if (id === null || row.kind === 'take' || row.alternatives?.length) continue
    // Una misión repetida en el paso cuenta una vez, y obligatoria si lo es en alguna fila.
    done.set(id, row.kind === 'optional' && done.get(id) !== false)
  }
  return [...done].map(([id, optional]) => ({ id, optional }))
}

const withoutKind = ({ typeId: _type, superTypeId: _superType, ...item }: ItemKind) => item

const claimKey = (item: number, quest: number) => `${item}#${quest}`

/** El tipo del juego de las llaves de mazmorra. */
const KEY_TYPE = 84
const isKey = (ask: QuestNeed) => ask.item.typeId === KEY_TYPE

/** Lo que no se gasta con cada misión se lleva una sola vez. */
const onlyOnce = (asks: QuestNeed[]) => asks.every((ask) => ask.held || isKey(ask))
const onlyHeld = (asks: QuestNeed[]) => asks.length > 0 && asks.every((ask) => ask.held)

/** Cuánto suman varias misiones. */
const total = (asks: QuestNeed[]) =>
  onlyOnce(asks)
    ? Math.max(...asks.map((ask) => ask.quantity))
    : asks.reduce((sum, ask) => sum + ask.quantity, 0)

/**
 * En qué pasos sale lo que pide cada misión: el primero que la hace, el primero que la obliga y el
 * último (de los que la obligan, si hay alguno).
 */
function questSteps(quests: { id: number; optional: boolean }[][]) {
  const places = new Map<number, { first: number; main?: number; last: number }>()
  quests.forEach((rows, n) => {
    for (const { id, optional } of rows) {
      const place = places.get(id) ?? { first: n, last: n }
      places.set(id, place)
      if (!optional || place.main === undefined) place.last = n
      if (!optional) place.main ??= n
    }
  })
  return places
}

/** Lo que una fila suma en Objetos. */
const counted = (need: Need) =>
  need.countsInTotal === false ? 0 : (need.countedQuantity ?? need.quantity ?? 1)

/** La cantidad de una fila y lo que cuenta de ella en Objetos, si no es toda. */
const amounts = (quantity: number, inTotal: number) => ({
  quantity,
  countsInTotal: inTotal > 0,
  ...(inTotal > 0 && inTotal < quantity && { countedQuantity: inTotal }),
})

/** Una fila y si su objeto se lleva una sola vez, lo pida quien lo pida. */
type Row = { need: Need; once: boolean }

/**
 * Las filas de las guías y las guardadas de un paso. Un objeto sale una vez: una fila guardada del
 * mismo, sin otras opciones ni apartado (que tienen su propia marca), se suma a la de las guías.
 */
function mergeRows(fromGuides: Row[], saved: Row[]): Need[] {
  const rows = [...fromGuides]
  for (const added of saved) {
    const { need } = added
    const item = relationId(need.item)
    const at = rows.findIndex(
      (row, n) =>
        n < fromGuides.length &&
        item !== null &&
        relationId(row.need.item) === item &&
        !need.alternatives?.length &&
        !need.group,
    )
    if (at < 0) {
      rows.push(added)
      continue
    }
    const row = rows[at].need
    const once = rows[at].once && added.once
    const join = (a: number, b: number) => (once ? Math.max(a, b) : a + b)
    const { countedQuantity: _counted, ...rest } = row
    rows[at] = {
      once,
      need: {
        ...rest,
        ...amounts(join(row.quantity ?? 1, need.quantity ?? 1), join(counted(row), counted(need))),
        reusable: (row.reusable && need.reusable) || undefined,
        ...(need.note && { note: need.note }),
        quests: [...(row.quests ?? []), ...(need.quests ?? [])],
      },
    }
  }
  return rows.map(({ need }) => need)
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
    return own.length ? [...new Set(own)] : quests[n].map(({ id }) => id)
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
    const rows = new Map<number, { asks: QuestNeed[]; must: QuestNeed[]; quests: number[] }>()
    for (const { id, optional } of quests[n]) {
      const { first, main, last } = places.get(id)!
      for (const ask of needsOf.get(id) ?? []) {
        if (isKey(ask) ? n !== last : n !== first && n !== main) continue
        if (claimed.has(claimKey(ask.itemId, id))) continue
        const row = rows.get(ask.itemId) ?? { asks: [], must: [], quests: [] }
        rows.set(ask.itemId, row)
        row.asks.push(ask)
        row.quests.push(id)
        if (!optional) row.must.push(ask)
      }
    }
    const fromGuides = [...rows.values()].map(({ asks, must, quests: ids }): Row => ({
      once: onlyOnce(asks),
      need: {
        // Sin su tipo: solo dice en qué grupo va, y la página se guarda en una caché con tope.
        item: withoutKind(asks[0].item) as Need['item'],
        ...amounts(total(asks), must.length ? total(must) : 0),
        category: needCategory(asks[0].item),
        ...(onlyHeld(asks) && { reusable: true }),
        quests: ids,
      },
    }))
    const saved = (step.needs ?? []).flatMap((need): Row[] => {
      if (need.hidden) return []
      const item = relationId(need.item)
      const asks = item === null ? [] : askedBy(item, questsOf(need, n))
      // Mover un objeto a otro paso no cambia que se conserve ni que baste con uno.
      const reusable = need.reusable || onlyHeld(asks)
      return [
        {
          once: reusable || (asks.length > 0 && onlyOnce(asks)),
          need: {
            ...need,
            quantity: need.quantity ?? (asks.length ? total(asks) : 1),
            ...(reusable && { reusable }),
          },
        },
      ]
    })
    return { ...step, needs: mergeRows(fromGuides, saved) }
  })
}
