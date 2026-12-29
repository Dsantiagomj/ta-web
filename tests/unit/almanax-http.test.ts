import { describe, expect, it, vi } from 'vitest'

import { handleAlmanaxMonth, handleAlmanaxYear } from '@/lib/almanax/http'
import type { AlmanaxDay } from '@/lib/almanax/types'

const now = () => Date.parse('2026-12-28T12:00:00Z')
const day: AlmanaxDay = {
  date: '2027-01-08',
  type: 'Botín',
  group: 'botin',
  bonus: 'Más botín en Bonta.',
  item: 'Arroz',
  icon: null,
  quantity: 3,
  kamas: 1517,
}

describe('GET /api/almanax/<mes>', () => {
  it('da los días del mes a cualquiera, y la CDN los guarda', async () => {
    const read = vi.fn(async () => [day])
    const response = await handleAlmanaxMonth('2027-01', { now, read })
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ days: [day] })
    expect(response.headers.get('cache-control')).toMatch(/^public.*s-maxage=3600/)
    expect(read).toHaveBeenCalledExactlyOnceWith('2027-01')
  })

  it.each(['2027-13', '2027-1', 'enero', '2026-10', '2028-01', '2027-01-08', ''])(
    'un mes que no se sabe (%s) es 404 sin leer nada',
    async (month) => {
      const read = vi.fn(async () => [day])
      expect((await handleAlmanaxMonth(month, { now, read })).status).toBe(404)
      expect(read).not.toHaveBeenCalled()
    },
  )

  it('responde a los dos meses de los bordes', async () => {
    const read = async () => []
    for (const month of ['2026-11', '2027-12']) {
      expect((await handleAlmanaxMonth(month, { now, read })).status, month).toBe(200)
    }
  })
})

describe('GET /api/almanax/anio', () => {
  it('da los días a cualquiera, y la CDN los guarda', async () => {
    const response = await handleAlmanaxYear(async () => [day])
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ days: [day] })
    expect(response.headers.get('cache-control')).toMatch(/^public.*s-maxage=3600/)
  })
})
