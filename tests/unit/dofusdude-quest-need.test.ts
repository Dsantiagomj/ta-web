import { describe, expect, it } from 'vitest'

import type { RawQuestObjective } from '@/lib/dofusdb/types'
import { questNeed, type Recipes } from '@/lib/dofusdude/quest-need'
import { BRING_ITEM, CRAFT_ITEM } from '@/lib/dofusdude/quest-objectives'

// Objetos de mentira: 1xx son materiales, 2xx objetos de misión y 900 una marca interna.
const superTypeOf = (id: number) => (id === 900 ? 26 : id >= 200 ? 14 : 9)

const craft = (id: number, quantity: number): RawQuestObjective => ({
  id,
  className: '',
  typeId: CRAFT_ITEM,
  parameters: { parameter0: id, parameter1: quantity },
})
const bring = (id: number, quantity: number): RawQuestObjective => ({
  id: id + 1000,
  className: '',
  typeId: BRING_ITEM,
  parameters: { parameter0: 1, parameter1: id, parameter2: quantity },
})

const need = (
  objectives: RawQuestObjective[],
  recipes: Recipes = new Map(),
  startCriterion = '',
) => {
  const { items, quantities } = questNeed(
    [{ id: 1, optimalLevel: 1, duration: 1, objectives }],
    startCriterion,
    recipes,
    superTypeOf,
  )
  return Object.fromEntries(items!.map((id, index) => [id, quantities![index]]))
}

describe('questNeed', () => {
  it('no pide una pieza que la misma misión manda fabricar', () => {
    const recipes: Recipes = new Map([
      [201, [{ dofusId: 101, quantity: 3 }]],
      [
        202,
        [
          { dofusId: 201, quantity: 1 },
          { dofusId: 102, quantity: 2 },
        ],
      ],
    ])
    expect(need([craft(201, 1), craft(202, 1)], recipes)).toEqual({ 101: 3, 102: 2 })
    expect(need([craft(201, 1), bring(202, 1)], recipes)).toEqual({ 101: 3, 102: 2, 202: 1 })
  })

  it('un objeto del criterio de inicio que también se entrega cuenta una vez', () => {
    expect(need([bring(203, 1)], new Map(), 'PL>9&PO=203')).toEqual({ 203: 1 })
  })

  it('las marcas internas del juego no se piden', () => {
    expect(need([bring(101, 5)], new Map(), 'PO=900&PO=204')).toEqual({ 101: 5, 204: 1 })
  })
})
