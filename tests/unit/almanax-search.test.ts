import { describe, expect, it } from 'vitest'

import { calendarFile } from '@/lib/almanax/calendar-file'
import { exampleSearch, nextOfEach, searchDays } from '@/lib/almanax/search'
import type { AlmanaxDay } from '@/lib/almanax/types'

const day = (date: string, over: Partial<AlmanaxDay> = {}): AlmanaxDay => ({
  date,
  type: 'Botín',
  group: 'botin',
  bonus: 'Un 50 % más de botín en la mazmorra de los jalatós.',
  item: 'Arroz',
  icon: null,
  quantity: 40,
  kamas: 2990,
  ...over,
})
const DAYS = [
  day('2027-01-01'),
  day('2027-01-02', { type: 'Experiencia', group: 'xp', bonus: 'Más experiencia en Brâkmar.' }),
  day('2027-01-03', { type: 'Abundancia de pesca', group: 'recoleccion', bonus: 'Más pescado.' }),
  day('2027-01-04', { item: 'Pluma de tofu' }),
]
const dates = (days: AlmanaxDay[]) => days.map(({ date }) => date)

describe('el buscador de bonus', () => {
  it('mira el nombre, lo que da y la ofrenda, sin acentos ni mayúsculas', () => {
    expect(dates(searchDays(DAYS, { text: 'BOTIN', group: null }))).toEqual([
      '2027-01-01',
      '2027-01-04',
    ])
    expect(dates(searchDays(DAYS, { text: 'brakmar', group: null }))).toEqual(['2027-01-02'])
    expect(dates(searchDays(DAYS, { text: ' tofu ', group: null }))).toEqual(['2027-01-04'])
  })

  it('casa con todas las palabras, en cualquier orden', () => {
    expect(dates(searchDays(DAYS, { text: 'jalatos arroz', group: null }))).toEqual(['2027-01-01'])
    expect(searchDays(DAYS, { text: 'jalatos pescado', group: null })).toEqual([])
  })

  it('el tipo se suma a lo escrito', () => {
    expect(dates(searchDays(DAYS, { text: '', group: 'xp' }))).toEqual(['2027-01-02'])
    expect(searchDays(DAYS, { text: 'arroz pluma', group: 'botin' })).toEqual([])
  })

  it('sin nada que buscar, el próximo día de cada tipo', () => {
    expect(dates(nextOfEach(DAYS))).toEqual(['2027-01-01', '2027-01-02', '2027-01-03'])
  })
})

describe('el ejemplo de quien no tiene Premium', () => {
  it('es la primera palabra que sale en tres días o más, con sus días', () => {
    const days = [...DAYS, day('2027-01-05'), day('2027-01-06')]
    const example = exampleSearch(days)
    expect(example?.text).toBe('mazmorra')
    expect(example?.dates).toEqual(['2027-01-01', '2027-01-04', '2027-01-05', '2027-01-06'])
  })

  it('no hay si ninguna sale en tres', () => {
    expect(exampleSearch(DAYS.slice(1, 3))).toBeNull()
  })
})

describe('el archivo de calendario', () => {
  const unfold = (file: string) => file.replaceAll('\r\n ', '')

  it('pone cada día de medianoche a medianoche en París, sin ocuparlo', () => {
    const file = unfold(calendarFile([day('2027-03-28')], Date.parse('2026-12-28T12:00:00Z')))
    const lines = file.split('\r\n')
    expect(lines[0]).toBe('BEGIN:VCALENDAR')
    expect(lines.at(-2)).toBe('END:VCALENDAR')
    expect(lines.at(-1)).toBe('')
    expect(lines).toContain('DTSTAMP:20261228T120000Z')
    // El 28 de marzo de 2027 cambia la hora: dura 23.
    expect(lines).toContain('DTSTART:20270327T230000Z')
    expect(lines).toContain('DTEND:20270328T220000Z')
    expect(lines).toContain('UID:almanax-2027-03-28@torrentearcano.com')
    expect(lines).toContain('SUMMARY:Almanax: Botín')
    expect(lines).toContain('TRANSP:TRANSPARENT')
  })

  it('escapa lo que el formato usa y no pasa de 75 bytes por línea', () => {
    const file = calendarFile(
      [day('2027-01-01', { bonus: 'Más botín, y ñandú; sí.\nY otra línea bastante más larga.' })],
      0,
    )
    expect(unfold(file)).toContain('Más botín\\, y ñandú\\; sí.\\nY otra línea')
    const bytes = file.split('\r\n').map((line) => new TextEncoder().encode(line).length)
    expect(Math.max(...bytes)).toBeLessThanOrEqual(75)
    expect(unfold(file)).toContain('Ofrenda: 40 × Arroz\\, en [-4\\,-24].')
  })
})
