import { describe, expect, it } from 'vitest'

import { stepsWithGuideNeeds, type QuestNeed } from '@/lib/checklists/guide-needs'
import type { Checklist } from '@/payload-types'

// «Necesitarás» de los pasos: lo que piden las guías de sus misiones y las excepciones guardadas.

type Step = NonNullable<Checklist['steps']>[number]
type Need = NonNullable<Step['needs']>[number]
type QuestRow = NonNullable<Step['quests']>[number]

const WHEAT = 1
const DOFUS = 2
const KEY = 3
const KINDS: Record<number, { typeId: number; superTypeId: number }> = {
  [WHEAT]: { typeId: 34, superTypeId: 9 },
  [DOFUS]: { typeId: 23, superTypeId: 13 },
  [KEY]: { typeId: 84, superTypeId: 9 },
}

const ask = (item: number, quantity: number, held = false): QuestNeed => ({
  itemId: item,
  item: Object.assign({ id: item, name: `Objeto ${item}` }, KINDS[item]),
  quantity,
  held,
})
const quest = (id: number, row: Partial<QuestRow> = {}): QuestRow => ({
  quest: id,
  kind: 'mandatory',
  ...row,
})
const step = (quests: QuestRow[], needs: Need[] = []): Step => ({ quests, needs })
const asks = (entries: Record<number, QuestNeed[]>) =>
  new Map(Object.entries(entries).map(([id, needs]) => [Number(id), needs]))

/** Lo que sale en cada paso: [objeto, cantidad, misiones]. */
const rows = (steps: Step[], needsOf: Map<number, QuestNeed[]>) =>
  stepsWithGuideNeeds(steps, needsOf).map((one) =>
    (one.needs ?? []).map((need) => [
      typeof need.item === 'object' && need.item ? need.item.id : (need.item ?? need.label),
      need.quantity,
      need.quests,
    ]),
  )

describe('lo que piden las guías', () => {
  it('va en el primer paso que hace la misión, no en el que solo la acepta ni en el que la repite', () => {
    const steps = [step([quest(10, { kind: 'take' })]), step([quest(10)]), step([quest(10)])]
    expect(rows(steps, asks({ 10: [ask(WHEAT, 5)] }))).toEqual([[], [[WHEAT, 5, [10]]], []])
  })

  it('suma lo que se gasta y toma la mayor petición de lo que solo hay que tener', () => {
    const steps = [step([quest(10), quest(11)])]
    const needsOf = asks({
      10: [ask(WHEAT, 5), ask(DOFUS, 1, true)],
      11: [ask(WHEAT, 7), ask(DOFUS, 1, true)],
    })
    expect(stepsWithGuideNeeds(steps, needsOf)[0].needs).toEqual([
      {
        item: { id: WHEAT, name: 'Objeto 1' },
        quantity: 12,
        category: 'resources',
        countsInTotal: true,
        quests: [10, 11],
      },
      {
        item: { id: DOFUS, name: 'Objeto 2' },
        quantity: 1,
        category: 'equipment',
        countsInTotal: true,
        reusable: true,
        quests: [10, 11],
      },
    ])
  })

  it('la llave de una mazmorra va en el último paso de la misión y es una sola para varias', () => {
    const steps = [step([quest(10), quest(11)]), step([quest(10), quest(11)])]
    const needsOf = asks({ 10: [ask(KEY, 1), ask(WHEAT, 5)], 11: [ask(KEY, 1)] })
    expect(rows(steps, needsOf)).toEqual([[[WHEAT, 5, [10]]], [[KEY, 1, [10, 11]]]])
  })

  it('la llave de una misión obligatoria no pasa a un paso donde es opcional', () => {
    const steps = [step([quest(10)]), step([quest(10, { kind: 'optional' })])]
    const shown = stepsWithGuideNeeds(steps, asks({ 10: [ask(KEY, 1)] }))
    expect(shown.map((one) => one.needs?.map((need) => need.countsInTotal))).toEqual([[true], []])
  })

  it('una misión repetida en el paso cuenta una vez', () => {
    const steps = [step([quest(10, { kind: 'optional' }), quest(10)])]
    expect(rows(steps, asks({ 10: [ask(WHEAT, 5)] }))).toEqual([[[WHEAT, 5, [10]]]])
  })

  it('una misión opcional que luego es obligatoria sale en los dos pasos y cuenta en el segundo', () => {
    const steps = [step([quest(10, { kind: 'optional' })]), step([quest(10)])]
    const shown = stepsWithGuideNeeds(steps, asks({ 10: [ask(WHEAT, 5)] }))
    expect(shown.map((one) => one.needs?.map((need) => need.countsInTotal))).toEqual([
      [false],
      [true],
    ])
  })

  it('lo de una misión opcional sale en la fila de la obligatoria sin contar en el total', () => {
    const steps = [step([quest(10, { kind: 'optional' }), quest(11)]), step([quest(10)])]
    const shown = stepsWithGuideNeeds(steps, asks({ 10: [ask(WHEAT, 5)], 11: [ask(WHEAT, 7)] }))
    expect(shown.map((one) => one.needs)).toMatchObject([
      [{ quantity: 12, countsInTotal: true, countedQuantity: 7 }],
      [{ quantity: 5, countsInTotal: true }],
    ])
    expect(shown[1].needs?.[0]).not.toHaveProperty('countedQuantity')
  })

  it('una fila que vale por varias misiones no lleva nada: cada una pide otra cosa', () => {
    const steps = [step([quest(10, { alternatives: [11] })])]
    expect(rows(steps, asks({ 10: [ask(WHEAT, 5)] }))).toEqual([[]])
  })
})

describe('las excepciones guardadas en el paso', () => {
  const needsOf = asks({ 10: [ask(WHEAT, 5)], 11: [ask(WHEAT, 7)] })

  it('mueven un objeto a otro paso, con la cantidad de la guía, sin repetirlo', () => {
    const steps = [step([], [{ item: WHEAT, quests: [10] }]), step([quest(10), quest(11)])]
    expect(rows(steps, needsOf)).toEqual([[[WHEAT, 5, [10]]], [[WHEAT, 7, [11]]]])
  })

  it('cambian la cantidad: la de la fila vale en lugar de la de la guía', () => {
    const steps = [step([quest(10)], [{ item: WHEAT, quantity: 9 }])]
    expect(rows(steps, needsOf)).toEqual([[[WHEAT, 9, undefined]]])
  })

  it('ocultan un objeto que la guía pide', () => {
    const steps = [step([quest(10)], [{ item: WHEAT, quests: [10], hidden: true }])]
    expect(rows(steps, needsOf)).toEqual([[]])
  })

  it('añaden lo que ninguna guía pide', () => {
    const steps = [step([quest(10)], [{ label: 'Kamas', quantity: 200 }, { item: DOFUS }])]
    expect(rows(steps, needsOf)).toEqual([
      [
        [WHEAT, 5, [10]],
        ['Kamas', 200, undefined],
        [DOFUS, 1, undefined],
      ],
    ])
  })

  it('una opción con «O también» vale por lo que pide la guía', () => {
    const alternatives = [{ item: WHEAT, quantity: 5 }]
    const steps = [step([quest(10)], [{ item: DOFUS, quantity: 1, alternatives }])]
    expect(rows(steps, needsOf)).toEqual([[[DOFUS, 1, undefined]]])
  })

  it('un objeto sale una vez en el paso aunque llegue de una guía y de una fila de otra misión', () => {
    const steps = [step([quest(10)], [{ item: WHEAT, quests: [11], note: 'Para luego' }])]
    expect(stepsWithGuideNeeds(steps, needsOf)[0].needs).toMatchObject([
      { quantity: 12, note: 'Para luego', quests: [10, 11] },
    ])
  })

  it('lo que solo hay que tener, movido a un paso que ya lo pide, sigue siendo uno', () => {
    const steps = [step([quest(10)], [{ item: DOFUS, quests: [11] }]), step([quest(11)])]
    const held = asks({ 10: [ask(DOFUS, 1, true)], 11: [ask(DOFUS, 1, true)] })
    expect(stepsWithGuideNeeds(steps, held).map((one) => one.needs)).toMatchObject([
      [{ quantity: 1, reusable: true, quests: [10, 11] }],
      [],
    ])
  })

  it('una llave movida a un paso que ya la pide sigue siendo una', () => {
    const steps = [step([quest(10)], [{ item: KEY, quests: [11] }]), step([quest(11)])]
    const keys = asks({ 10: [ask(KEY, 1)], 11: [ask(KEY, 1)] })
    expect(rows(steps, keys)).toEqual([[[KEY, 1, [10, 11]]], []])
  })

  it('un objeto movido a otro paso se sigue conservando', () => {
    const steps = [step([], [{ item: DOFUS, quests: [10] }]), step([quest(10)])]
    const held = asks({ 10: [ask(DOFUS, 1, true)] })
    expect(stepsWithGuideNeeds(steps, held)[0].needs).toMatchObject([
      { quantity: 1, reusable: true },
    ])
  })

  it('una fila que no cuenta en el total se junta con la de la guía: solo cuenta lo de la guía', () => {
    const steps = [step([quest(10)], [{ item: WHEAT, quests: [12], countsInTotal: false }])]
    expect(stepsWithGuideNeeds(steps, needsOf)[0].needs).toMatchObject([
      { quantity: 6, countsInTotal: true, countedQuantity: 5 },
    ])
  })

  it('una lista sin nada de las guías queda como está guardada', () => {
    const needs = [{ item: WHEAT, quantity: 3, quests: [10] }]
    expect(stepsWithGuideNeeds([step([quest(10)], needs)], new Map())[0].needs).toEqual(needs)
  })
})
