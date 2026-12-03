import { describe, expect, it } from 'vitest'

import {
  coverageText,
  guideCoverage,
  indexQuestPlaces,
  placeText,
} from '@/lib/achievements/list-columns'

// S6: la lista de logros dice cuántas de sus misiones tienen guía publicada, y la de guías,
// de qué logro, paso y vía es cada una.

const monarchist = {
  id: 6,
  name: 'El monárquico',
  paths: [{ name: 'Traidor' }, { name: 'No traidor' }],
  quests: [
    { id: 'a', quests: [208] },
    { id: 'b', quests: [209] },
    { id: 'c', quests: [211] },
    { id: 'd', quests: [216, 215] },
    { id: 'e', quests: [217, 221] },
  ],
}

describe('guideCoverage', () => {
  it('cuenta cada misión del logro una vez y las que tienen guía publicada', () => {
    const page = { quests: [...monarchist.quests, { id: 'f', quests: [208] }] }
    expect(guideCoverage(page, new Set([208, 209, 216]))).toEqual({ guided: 3, total: 7 })
  })

  it('un logro sin misiones tiene cero de cero', () => {
    expect(guideCoverage({ quests: null }, new Set([1]))).toEqual({ guided: 0, total: 0 })
  })
})

describe('coverageText', () => {
  it('dice «N de M», o que no tiene misiones', () => {
    expect(coverageText({ guided: 3, total: 7 })).toBe('3 de 7')
    expect(coverageText({ guided: 0, total: 0 })).toBe('Sin misiones')
  })
})

describe('placeText', () => {
  it('nombra el logro, el paso y la vía de la misión de una guía', () => {
    const index = indexQuestPlaces([monarchist])
    expect(placeText(index.get(215))).toBe('El monárquico · paso 4 · vía No traidor')
    expect(placeText(index.get(209))).toBe('El monárquico · paso 2')
  })

  it('una misión que no está en ningún logro lo dice', () => {
    expect(placeText(indexQuestPlaces([monarchist]).get(999))).toBe('Sin logro')
  })

  it('si la misión está en dos logros, vale el primero que llega', () => {
    const other = { id: 9, name: 'Otro', paths: [], quests: [{ id: 'x', quests: [215] }] }
    expect(placeText(indexQuestPlaces([monarchist, other]).get(215))).toMatch(/^El monárquico/)
  })
})
