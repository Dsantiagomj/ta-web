import { describe, expect, it } from 'vitest'

import {
  overridesByStep,
  parseNumbering,
} from '../../scripts/import/checklists/progression-numbering'

// La numeración de la checklist de progresión: la clave estable de cada paso, que va en su
// legacyNumber, y las paradas a mano por esa clave.

const rows = [
  { step: 1, key: 1, from: [1] },
  { step: 2, key: 3, from: [3, 2] },
  { step: 3, key: 301, from: [3] },
]

describe('parseNumbering', () => {
  it('un paso por número, en orden, con su clave', () => {
    expect(parseNumbering(JSON.stringify(rows), 3)).toEqual(rows)
  })

  it('no vale si no cuadra con el Markdown, salta un número o repite una clave', () => {
    expect(() => parseNumbering(JSON.stringify(rows), 4)).toThrow('3 pasos y el Markdown 4')
    expect(() => parseNumbering(JSON.stringify([rows[0], rows[2]]), 2)).toThrow(
      'salta en el paso 2',
    )
    expect(() => parseNumbering(JSON.stringify([rows[0], { ...rows[1], key: 1 }]), 2)).toThrow(
      'repite una clave',
    )
  })
})

describe('overridesByStep', () => {
  it('cada parada a mano va al número del paso que tiene su clave', () => {
    const stops = [
      { step: 301, quest: 7, objective: 2, why: 'a' },
      { step: 3, quest: 8, objective: null, why: 'b' },
    ]
    expect(overridesByStep(stops, rows)).toEqual(
      new Map([
        [3, [{ quest: 7, objective: 2 }]],
        [2, [{ quest: 8, objective: null }]],
      ]),
    )
  })

  it('una parada de una clave que no está se dice', () => {
    expect(() => overridesByStep([{ step: 9, quest: 1, objective: 0, why: '' }], rows)).toThrow(
      'clave 9',
    )
  })
})
