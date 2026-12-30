import { describe, expect, it } from 'vitest'

import { LEVEL_BANDS, openBands, startsIn } from '@/lib/achievements/metalogros-levels'

describe('los niveles de /metalogros', () => {
  it('un logro es del tramo en el que empieza, no de todos los que pasa', () => {
    expect(startsIn([20, 120], '1-50')).toBe(true)
    expect(startsIn([20, 120], '51-100')).toBe(false)
    expect(startsIn([200, 200], '200-200')).toBe(true)
    expect(startsIn([199, 200], '200-200')).toBe(false)
  })

  it('sin tramo valen todos, también el que no dice su nivel', () => {
    expect(startsIn(undefined, '')).toBe(true)
    expect(startsIn(undefined, '1-50')).toBe(false)
  })

  it('los tramos cubren del 1 al 200 sin huecos ni repetidos', () => {
    for (let level = 1; level <= 200; level += 1)
      expect(
        LEVEL_BANDS.filter((band) => band && startsIn([level, level], band)),
        String(level),
      ).toHaveLength(1)
  })

  it('de una zona, solo se pueden elegir los tramos en los que empieza algún logro', () => {
    expect(openBands([[20, 60], [55, 200], undefined])).toEqual(['1-50', '51-100'])
  })
})
