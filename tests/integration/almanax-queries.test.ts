import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { readAlmanax, readAlmanaxDays } from '@/lib/almanax/queries'

import { startPayload } from './payload'

// Lo que lee /almanax: los días guardados, con lo que Torre corrigió del objeto.

const ITEM_IDS = [997_101, 997_102, 997_103]
let payload: Payload

async function cleanUp() {
  await payload.delete({ collection: 'almanax-days', where: { id: { exists: true } } })
  await payload.delete({ collection: 'items', where: { dofusId: { in: ITEM_IDS } } })
}

beforeAll(async () => {
  payload = await startPayload()
  await cleanUp()
  const names = [
    { name: 'Arroz' },
    { name: 'Pluma', correction: { name: 'Pluma de tofu' } },
    { name: 'Secreto', correction: { hidden: true } },
  ]
  const items = await Promise.all(
    names.map((data, index) =>
      payload.create({ collection: 'items', data: { dofusId: ITEM_IDS[index]!, ...data } }),
    ),
  )
  const day = (date: string, item?: number) =>
    payload.create({
      collection: 'almanax-days',
      data: { date, bonusType: 'Botín', bonus: 'Más botín.', item, quantity: 3, kamas: 1517 },
    })
  await Promise.all([
    day('2026-12-29', items[0]!.id),
    day('2026-12-30', items[0]!.id),
    day('2026-12-31', items[1]!.id),
    day('2027-01-01', items[2]!.id),
    day('2027-01-02'),
    day('2027-02-07', items[0]!.id),
    day('2027-02-08', items[0]!.id),
    day('2027-12-15', items[0]!.id),
  ])
})

afterAll(async () => {
  await cleanUp()
  await payload.destroy()
})

describe('los días del Almanax', () => {
  it('van por fecha, con el nombre que corrigió Torre y de qué es el bonus', async () => {
    const days = await readAlmanaxDays(payload, '2026-12-30', '2027-01-31')
    expect(days.map(({ date, item }) => [date, item])).toEqual([
      ['2026-12-30', 'Arroz'],
      ['2026-12-31', 'Pluma de tofu'],
    ])
    expect(days[0]).toEqual({
      date: '2026-12-30',
      type: 'Botín',
      group: 'botin',
      bonus: 'Más botín.',
      item: 'Arroz',
      icon: null,
      quantity: 3,
      kamas: 1517,
    })
  })

  it('la página lleva de hoy al final del calendario, unos días más, y el último que se sabe', async () => {
    const { today, days, last } = await readAlmanax(payload, '2026-12-30')
    expect(today).toBe('2026-12-30')
    // El calendario acaba el 31 de enero: con siete días más, el 7 de febrero.
    expect(days.map(({ date }) => date)).toEqual(['2026-12-30', '2026-12-31', '2027-02-07'])
    expect(last).toBe('2027-12-15')
  })
})
