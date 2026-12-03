import { describe, expect, it } from 'vitest'

import { questPlace, questPlaces, type RouteState } from '@/lib/achievements/route-model'

// S5: la tarjeta de una guía dice en qué paso y en qué vía de su logro va su misión, y qué
// misiones hace quien sigue esa vía, con la misma lectura que splitPaths.

const row = (id: string, ...quests: number[]) => ({ id, name: '', quests })

// El monárquico: tres comunes y dos pasos divididos (Traidor, No traidor).
const monarchist: RouteState = {
  paths: ['Traidor', 'No traidor'],
  rows: [row('a', 208), row('b', 209), row('c', 211), row('d', 216, 215), row('e', 217, 221)],
}

describe('questPlace', () => {
  it('una misión que no está en el logro no tiene sitio', () => {
    expect(questPlace(monarchist, 999)).toBeNull()
  })

  it('una misión de un paso dividido dice su paso, su vía y las misiones de esa vía', () => {
    expect(questPlace(monarchist, 215)).toEqual({
      step: 4,
      lane: 1,
      path: 'No traidor',
      trail: [208, 209, 211, 215, 221],
      splitsLater: false,
    })
  })

  it('una misión común de un logro con vías no tiene vía y avisa de que luego se divide', () => {
    expect(questPlace(monarchist, 209)).toEqual({
      step: 2,
      lane: null,
      path: null,
      trail: [208, 209, 211],
      splitsLater: true,
    })
  })

  it('sin vías, la fila de misiones es la primera de cada paso, y la propia en su paso', () => {
    const classQuests: RouteState = {
      paths: [],
      rows: [row('a', 1), row('b', 2, 3, 4), row('c', 5)],
    }
    expect(questPlace(classQuests, 3)).toEqual({
      step: 2,
      lane: null,
      path: null,
      trail: [1, 3, 5],
      splitsLater: false,
    })
  })

  it('una fila después de la división es de todas las vías y sigue en la de la misión', () => {
    const after: RouteState = {
      paths: ['A', 'B'],
      rows: [row('a', 1), row('b', 2, 3), row('c', 4)],
    }
    expect(questPlace(after, 4)).toEqual({
      step: 3,
      lane: null,
      path: null,
      trail: [1, 2, 4],
      splitsLater: false,
    })
    expect(questPlace(after, 3)?.trail).toEqual([1, 3, 4])
  })
})

describe('questPlaces', () => {
  it('lee los logros tal como llegan de la API (depth 0) y salta los que no tienen la misión', () => {
    const docs = [
      {
        id: 6,
        name: 'El monárquico',
        paths: [{ name: 'Traidor' }, { name: 'No traidor' }],
        quests: [
          { id: 'a', name: '', quests: [208] },
          { id: 'd', name: null, quests: [216, 215] },
        ],
      },
      { id: 7, name: 'Otro', paths: null, quests: [{ id: 'x', quests: [1] }] },
    ]
    expect(questPlaces(docs, 215)).toEqual([
      {
        id: 6,
        name: 'El monárquico',
        place: { step: 2, lane: 1, path: 'No traidor', trail: [208, 215], splitsLater: false },
      },
    ])
  })
})
