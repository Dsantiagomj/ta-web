import { describe, expect, it } from 'vitest'

import {
  achievementMark,
  achievementProgress,
  achievementRowsAttr,
  isAchievementDone,
  zoneProgress,
} from '@/lib/achievements/completion'

const having =
  (...ids: number[]) =>
  (id: number) =>
    ids.includes(id)

describe('achievementRowsAttr', () => {
  it('filas por espacios, alternativas por comas y cada vía tras una barra', () => {
    expect(achievementRowsAttr([[1], [2, 3]], [])).toBe('1 2,3')
    expect(
      achievementRowsAttr(
        [[208]],
        [
          [[209], [211]],
          [[210], [212]],
        ],
      ),
    ).toBe('208|209 211|210 212')
    // Sin misiones comunes, las vías empiezan igual tras la primera barra.
    expect(achievementRowsAttr([], [[[1]], [[2]]])).toBe('|1|2')
  })

  it('una fila que el juego pide entera, con +', () => {
    expect(achievementRowsAttr([[1], { all: [2, 3] }], [])).toBe('1 2+3')
  })

  it('sin misiones no hay nada que marcar', () => {
    expect(achievementRowsAttr([], [])).toBeUndefined()
  })
})

describe('achievementMark', () => {
  const rows = (value: string, ...ids: number[]) => achievementMark(value, having(...ids)).rows

  it('una fila por misión: de las alternativas vale una, y las que van todas se separan', () => {
    expect(rows('1 2,3 4+5')).toEqual([[1], [2, 3], [4], [5]])
  })

  it('con vías, las comunes y las de la más avanzada; sin empezar, la primera', () => {
    const value = '208|209 211|210 212'
    expect(rows(value)).toEqual([[208], [209], [211]])
    expect(rows(value, 210)).toEqual([[208], [210], [212]])
    expect(rows('|1|2')).toEqual([[1]])
  })
})

describe('achievementProgress', () => {
  it('cuenta filas, no misiones: una de alternativas está hecha con cualquiera', () => {
    expect(achievementProgress('1 2,3', having())).toEqual({ done: 0, total: 2 })
    expect(achievementProgress('1 2,3', having(3))).toEqual({ done: 1, total: 2 })
    expect(achievementProgress('1 2,3', having(2, 3))).toEqual({ done: 1, total: 2 })
    expect(achievementProgress('1 2,3', having(1, 3))).toEqual({ done: 2, total: 2 })
  })

  it('una fila que pide todas sus misiones está hecha solo con todas', () => {
    expect(achievementProgress('1 2+3', having(1, 2))).toEqual({ done: 1, total: 2 })
    expect(achievementProgress('1 2+3', having(1, 2, 3))).toEqual({ done: 2, total: 2 })
  })

  it('con vías: las comunes y las de la vía más avanzada', () => {
    const value = '208|209 211|210 212'
    expect(achievementProgress(value, having(208, 209, 211))).toEqual({ done: 3, total: 3 })
    expect(achievementProgress(value, having(208, 210, 212))).toEqual({ done: 3, total: 3 })
    // Mezclar misiones de dos vías no lo completa.
    expect(achievementProgress(value, having(208, 209, 212))).toEqual({ done: 2, total: 3 })
    // Una vía entera sin las comunes, tampoco.
    expect(achievementProgress(value, having(209, 211))).toEqual({ done: 2, total: 3 })
  })

  it('con vías de distinto largo, la que está completa gana a la que lleva más misiones', () => {
    expect(achievementProgress('|1|2 3 4', having(1, 2, 3))).toEqual({ done: 1, total: 1 })
  })
})

describe('isAchievementDone', () => {
  it('con todas sus filas hechas', () => {
    expect(isAchievementDone({ rows: '1 2' }, having(1))).toBe(false)
    expect(isAchievementDone({ rows: '1 2' }, having(1, 2))).toBe(true)
  })

  it('nunca si pide algo más que misiones, o si no tiene misiones', () => {
    expect(isAchievementDone({ rows: '1 2', more: true }, having(1, 2))).toBe(false)
    expect(isAchievementDone({}, having(1, 2))).toBe(false)
  })
})

describe('zoneProgress', () => {
  it('Astrub: cuentan todos sus logros, así que se completa', () => {
    const zone = [{ rows: '1' }, { rows: '2 3' }]
    expect(zoneProgress(zone, having(1, 2))).toEqual({ done: 1, total: 2, complete: false })
    expect(zoneProgress(zone, having(1, 2, 3))).toEqual({ done: 2, total: 2, complete: true })
  })

  it('Vulkania: con los que cuentan hechos llega a «3 de 3», pero no está completo', () => {
    const zone = [
      { rows: '1' },
      { rows: '2' },
      { rows: '3' },
      // Con misiones y además un objeto; sin misiones.
      { rows: '4 5', more: true },
      {},
    ]
    expect(zoneProgress(zone, having(1, 2, 3, 4, 5))).toEqual({
      done: 3,
      total: 3,
      complete: false,
    })
  })

  it('Alineamiento: sin ningún logro que cuente, ni avance ni completo', () => {
    expect(zoneProgress([{}, {}], having(1))).toEqual({ done: 0, total: 0, complete: false })
    expect(zoneProgress([], having(1))).toEqual({ done: 0, total: 0, complete: false })
  })
})
