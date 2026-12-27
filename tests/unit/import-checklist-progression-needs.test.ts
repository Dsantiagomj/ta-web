import { describe, expect, it } from 'vitest'

import { stepNeeds } from '../../scripts/import/checklists/progression-needs'
import type { GameData, GameQuest } from '../../scripts/import/checklists/progression-game'
import { needCategory } from '../../src/lib/checklists/need-category'

// «Necesitarás» de cada paso de la checklist de progresión: lo que piden los objetivos de DofusDB
// de las misiones que el paso hace, con su cantidad y su categoría, sin repetir objeto.

const objective = (kind: string, fields: Partial<GameQuest['objectives'][number]> = {}) => ({
  kind,
  monsterId: null,
  npcId: null,
  itemId: null,
  quantity: null,
  text: null,
  ...fields,
})

const quest = (
  dofusId: number,
  objectives: GameQuest['objectives'],
  needs: GameQuest['needs'] = [],
): GameQuest => ({
  dofusId,
  name: `Q${dofusId}`,
  achievement: null,
  criterion: null,
  objectives,
  needs,
})

function game(quests: GameQuest[]): GameData {
  return {
    quests: new Map(quests.map((q) => [q.dofusId, q])),
    achievements: new Map(),
    monsters: new Map([[50, 'Nelwynn']]),
    npcs: new Map(),
    items: new Map([
      [1, { name: 'Salvia', typeId: 38, superTypeId: 9 }],
      [2, { name: 'Pan de los campos', typeId: 33, superTypeId: 6 }],
      [3, { name: 'Carta de Zeurg', typeId: 84, superTypeId: 14 }],
      [4, { name: 'Dragopavo pelirrojo', typeId: 331, superTypeId: 12 }],
      [5, { name: 'Corona del Wey Wabbit', typeId: 16, superTypeId: 10 }],
      [6, { name: 'Alma capturada: Nelwynn', typeId: 327, superTypeId: 6 }],
      [7, { name: 'Ámbar', typeId: 50, superTypeId: 9 }],
      [8, { name: 'Coronel Lyeno', typeId: 32, superTypeId: 20 }],
      [9, { name: 'Milagro', typeId: 31, superTypeId: 19 }],
      [11, { name: 'Señal de Zíar', typeId: 169, superTypeId: 23 }],
      [12, { name: 'Formulario de pesquisa n.° 36', typeId: 80, superTypeId: 6 }],
    ]),
    dungeons: new Map(),
    bonta: new Map(),
    series: [],
    souls: new Map([[50, 6]]),
  }
}

describe('needCategory', () => {
  it('por el supertipo de DofusDB, como las de Torre', () => {
    expect(needCategory({ typeId: 38, superTypeId: 9 })).toBe('resources') // Salvia
    expect(needCategory({ typeId: 33, superTypeId: 6 })).toBe('consumables') // Pan
    expect(needCategory({ typeId: 327, superTypeId: 6 })).toBe('souls') // Alma capturada: X
    expect(needCategory({ typeId: 83, superTypeId: 70 })).toBe('souls') // Piedra de alma
    expect(needCategory({ typeId: 331, superTypeId: 12 })).toBe('creatures') // Dragopavo
    expect(needCategory({ typeId: 16, superTypeId: 10 })).toBe('equipment') // Corona
    expect(needCategory({ typeId: 251, superTypeId: 22 })).toBe('cosmetics') // Daga
  })
})

describe('stepNeeds', () => {
  it('suma lo que se entrega, enseña una vez lo que se enseña y deja fuera los objetos de misión', () => {
    const data = game([
      quest(10, [
        objective('bring', { itemId: 1, quantity: 40 }),
        objective('bring', { itemId: 3, quantity: 1 }),
        objective('show', { itemId: 5, quantity: 1 }),
        objective('show', { itemId: 5, quantity: 1 }),
      ]),
      quest(11, [objective('bring', { itemId: 1, quantity: 5 })]),
    ])
    const needs = stepNeeds(
      [
        { quest: 10, from: 0, to: null, kind: 'mandatory' },
        { quest: 11, from: 0, to: null, kind: 'mandatory' },
      ],
      data,
    )
    expect(needs).toEqual([
      {
        item: '1',
        name: 'Salvia',
        quantity: 45,
        note: null,
        category: 'resources',
        countsInTotal: true,
        quests: [10, 11],
      },
      {
        item: '5',
        name: 'Corona del Wey Wabbit',
        quantity: 1,
        note: null,
        category: 'equipment',
        countsInTotal: true,
        reusable: true,
        quests: [10],
      },
    ])
  })

  it('deja fuera lo que no es un objeto del inventario: seguidores y bendiciones; los compañeros van', () => {
    const data = game([
      quest(
        13,
        [
          objective('show', { itemId: 8, quantity: 1 }),
          objective('bring', { itemId: 9, quantity: 1 }),
          objective('show', { itemId: 11, quantity: 1 }),
          objective('bring', { itemId: 12, quantity: 1 }),
          objective('bring', { itemId: 7, quantity: 2 }),
        ],
        [
          { item: 8, quantity: 1 },
          { item: 9, quantity: 1 },
        ],
      ),
    ])
    const needs = stepNeeds([{ quest: 13, from: 0, to: null, kind: 'mandatory' }], data)
    expect(needs.map((need) => need.name)).toEqual(['Señal de Zíar', 'Ámbar'])
  })

  it('las almas que se llevan son su objeto «Alma capturada»; las criaturas, criaturas', () => {
    const data = game([
      quest(12, [
        objective('bring', { monsterId: 50, quantity: 1 }),
        objective('bring', { itemId: 4, quantity: 1 }),
      ]),
    ])
    expect(stepNeeds([{ quest: 12, from: 0, to: null, kind: 'mandatory' }], data)).toMatchObject([
      { item: '6', name: 'Alma capturada: Nelwynn', category: 'souls', quantity: 1 },
      { item: '4', category: 'creatures' },
    ])
  })

  it('una misión que pide decenas de almas (la eterna cosecha) lleva una sola fila con su texto', () => {
    const many = Array.from({ length: 25 }, () =>
      objective('bring', { monsterId: 50, quantity: 1 }),
    )
    const data = game([quest(16, many)])
    expect(stepNeeds([{ quest: 16, from: 0, to: null, kind: 'mandatory' }], data)).toEqual([
      {
        item: 'x:Las 25 almas de «Q16»',
        name: 'Las 25 almas de «Q16»',
        quantity: 25,
        note: null,
        category: 'souls',
        countsInTotal: true,
        quests: [16],
      },
    ])
  })

  it('una parada reparte: antes de ella, este paso; desde ella, el que la termina', () => {
    const data = game([
      quest(13, [
        objective('bring', { itemId: 1, quantity: 10 }),
        objective('fight', { monsterId: 50, quantity: 1 }),
        objective('bring', { itemId: 2, quantity: 3 }),
      ]),
    ])
    expect(
      stepNeeds([{ quest: 13, from: 0, to: 1, kind: 'mandatory' }], data).map((n) => n.name),
    ).toEqual(['Salvia'])
    expect(
      stepNeeds([{ quest: 13, from: 1, to: null, kind: 'mandatory' }], data).map((n) => n.name),
    ).toEqual(['Pan de los campos'])
  })

  it('lo que DofusDB pide además (lo que se fabrica) va donde se termina la misión', () => {
    const data = game([
      quest(14, [objective('craft', { itemId: 3, quantity: 1 })], [{ item: 7, quantity: 60 }]),
    ])
    expect(stepNeeds([{ quest: 14, from: 0, to: null, kind: 'mandatory' }], data)).toMatchObject([
      { item: '7', name: 'Ámbar', quantity: 60 },
    ])
    expect(stepNeeds([{ quest: 14, from: 0, to: 0, kind: 'mandatory' }], data)).toEqual([])
  })

  it('lo de una misión opcional sale en el paso, pero no cuenta en los totales', () => {
    const data = game([quest(15, [objective('bring', { itemId: 1, quantity: 2 })])])
    expect(stepNeeds([{ quest: 15, from: 0, to: null, kind: 'optional' }], data)).toMatchObject([
      { item: '1', countsInTotal: false },
    ])
  })
})
