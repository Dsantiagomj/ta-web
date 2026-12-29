import { describe, expect, it } from 'vitest'

import { bonusGroup } from '@/lib/almanax/bonus-groups'
import { calendarMonth, shiftMonth } from '@/lib/almanax/calendar'
import { almanaxDay, dayStart, daysBetween, secondsToNextDay, shiftDay } from '@/lib/almanax/day'

const at = (iso: string) => Date.parse(iso)

describe('el día del Almanax es el de París', () => {
  it('cambia a medianoche allí, también con el horario de verano', () => {
    expect(almanaxDay(at('2026-12-28T22:59:59Z'))).toBe('2026-12-28')
    expect(almanaxDay(at('2026-12-28T23:00:00Z'))).toBe('2026-12-29')
    expect(almanaxDay(at('2027-07-01T21:59:59Z'))).toBe('2027-07-01')
    expect(almanaxDay(at('2027-07-01T22:00:00Z'))).toBe('2027-07-02')
  })

  it.each([
    ['2026-12-29', '2026-12-28T23:00:00Z'],
    ['2027-07-02', '2027-07-01T22:00:00Z'],
    // Los días en que cambia la hora: a medianoche sigue la de antes.
    ['2027-03-28', '2027-03-27T23:00:00Z'],
    ['2027-03-29', '2027-03-28T22:00:00Z'],
    ['2027-10-31', '2027-10-30T22:00:00Z'],
    ['2027-11-01', '2027-10-31T23:00:00Z'],
  ])('el %s empieza en %s', (date, start) => {
    expect(new Date(dayStart(date)).toISOString()).toBe(start.replace('Z', '.000Z'))
  })

  it('dice cuántos segundos quedan, nunca cero', () => {
    expect(secondsToNextDay(at('2026-12-28T22:00:00Z'))).toBe(3600)
    expect(secondsToNextDay(at('2026-12-28T22:59:59.999Z'))).toBe(1)
    expect(secondsToNextDay(at('2026-12-28T23:00:00Z'))).toBe(86400)
  })

  it('suma y resta días por encima de los meses y los años', () => {
    expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01')
    expect(shiftDay('2027-03-01', -1)).toBe('2027-02-28')
    expect(daysBetween('2026-12-28', '2027-01-04')).toBe(7)
    expect(daysBetween('2027-01-04', '2026-12-28')).toBe(-7)
  })
})

describe('el calendario', () => {
  it('el mes en curso empieza en esta semana y sigue cinco, sin huecos', () => {
    // El 28 de diciembre de 2026 es lunes; el 30, miércoles.
    const { blanks, dates } = calendarMonth('2026-12', '2026-12-30')
    expect(blanks).toBe(0)
    expect(dates).toHaveLength(35)
    expect(dates[0]).toBe('2026-12-28')
    expect(dates.at(-1)).toBe('2027-01-31')
  })

  it('los demás, del día 1 al último, con los huecos hasta su día de la semana', () => {
    // El 1 de enero de 2027 es viernes.
    const { blanks, dates } = calendarMonth('2027-01', '2026-12-30')
    expect(blanks).toBe(4)
    expect(dates).toHaveLength(31)
    expect(dates[0]).toBe('2027-01-01')
    expect(calendarMonth('2028-02', '2026-12-30').dates).toHaveLength(29)
  })

  it('pasa de un mes a otro y de un año a otro', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftMonth('2027-01', -1)).toBe('2026-12')
  })
})

describe('el tipo de cada bonus', () => {
  it.each([
    ['Puntos de experiencia', 'xp'],
    ['Puntos de experiencia y de botín en los piratas', 'xp'],
    ['Botín', 'botin'],
    ['Recaudadores codiciosos', 'botin'],
    ['Anomalías Temporales', 'botin'],
    ['Mayores retos', 'retos'],
    ['Retos de las mazmorras', 'retos'],
    ['Abundancia de recolección (cosecha)', 'recoleccion'],
    ['Naturaleza generosa', 'recoleccion'],
    ['Economía de ingredientes', 'oficios'],
    ['Experiencia de oficios', 'oficios'],
    ['Forjamagia mejorada', 'oficios'],
    ['Misión repetible', 'misiones'],
    ['Experiencia de misiones', 'misiones'],
    ['Cofre del tesoro', 'misiones'],
    ['Monturas sabias', 'cria'],
    ['Experiencia de mascotas', 'cria'],
    ['Kolichas', 'koliseo'],
    ['Experiencia de koliseo', 'koliseo'],
    ['Día de Año Nuevo', 'especial'],
  ])('%s es de %s', (type, group) => {
    expect(bonusGroup(type, '')).toBe(group)
  })

  it('un nombre que no dice nada se decide por lo que da', () => {
    expect(
      bonusGroup('Condumio del bueno', 'Los bonus que se consiguen al superar un reto aumentan.'),
    ).toBe('retos')
    expect(bonusGroup('Bendición de Miss Triste', 'Un tratamiento de fealdad.')).toBe('especial')
  })
})
