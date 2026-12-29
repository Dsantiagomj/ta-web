import { describe, expect, it } from 'vitest'

import { almanaxDays } from '@/lib/dofusdude/almanax'

// El Almanax de una versión de dofusdude (MAPPED_ALMANAX.json): cada fila es un día del
// calendario del juego, con las fechas en que cae.

const row = (over: Record<string, unknown> = {}) => ({
  days: ['2027-01-08'],
  offering: { itemId: 2500, itemCategoryId: 2, itemName: { es: 'Kólerat muerto' }, quantity: 3 },
  bonus: { es: 'La ganancia de experiencia aumenta un 50%.' },
  bonusType: { es: 'Puntos de experiencia' },
  rewardKamas: 1517,
  ...over,
})
const file = (...rows: unknown[]) => new TextEncoder().encode(JSON.stringify(rows))

describe('almanaxDays', () => {
  it('da un día por fecha, en orden, con su ofrenda y su bonus', () => {
    const days = almanaxDays(file(row({ days: ['2027-12-10', '2026-12-31'] }), row()))

    expect(days.map((day) => day.date)).toEqual(['2026-12-31', '2027-01-08', '2027-12-10'])
    expect(days[1]).toEqual({
      date: '2027-01-08',
      itemDofusId: 2500,
      quantity: 3,
      kamas: 1517,
      bonusType: 'Puntos de experiencia',
      bonus: 'La ganancia de experiencia aumenta un 50%.',
    })
  })

  it('una fila sin fechas no cae este año: no cuenta', () => {
    expect(almanaxDays(file(row({ days: null }), row()))).toHaveLength(1)
  })

  it('deja el texto como se lee en el juego, sin marcas ni la errata del arroz', () => {
    const [monsters, rice] = almanaxDays(
      file(
        row({
          bonus: { es: 'Con {{monsterRace,46::tofus}} y {{monsterRace,267::tofus regordetes}}.' },
        }),
        row({
          days: ['2027-01-09'],
          bonus: { es: 'La cantidad de <b>centeno</b> y de arrozque  recolecten los campesinos.' },
        }),
      ),
    )

    expect(monsters!.bonus).toBe('Con tofus y tofus regordetes.')
    expect(rice!.bonus).toBe('La cantidad de centeno y de arroz que recolecten los campesinos.')
  })

  it.each([
    ['sin objeto', row({ offering: { quantity: 3 } })],
    ['sin cantidad', row({ offering: { itemId: 2500 } })],
    ['sin bonus en español', row({ bonus: { fr: 'Gains' } })],
    ['sin tipo de bonus', row({ bonusType: {} })],
    ['sin kamas', row({ rewardKamas: undefined })],
    ['con una fecha que no lo es', row({ days: ['8/1/2027'] })],
  ])('%s falla: el formato cambió', (_case, bad) => {
    expect(() => almanaxDays(file(row({ days: ['2027-01-09'] }), bad))).toThrow(/formato cambió/)
  })

  it('sin ningún día, o si no es una lista, falla', () => {
    expect(() => almanaxDays(file())).toThrow(/MAPPED_ALMANAX/)
    expect(() => almanaxDays(new TextEncoder().encode('{}'))).toThrow(/formato cambió/)
  })
})
