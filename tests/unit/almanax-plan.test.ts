import { describe, expect, it } from 'vitest'

import {
  DEFAULT_PLAN,
  offeringsOf,
  planDates,
  planOf,
  teamOf,
  teamsOf,
  timesOf,
  toggleDay,
} from '@/lib/almanax/plan'
import type { AlmanaxDay } from '@/lib/almanax/types'

const TODAY = '2026-12-28'
const LAST = '2027-12-15'
const plan = (over: object) => planOf({ ...DEFAULT_PLAN, ...over })

describe('lo guardado', () => {
  it('se lee valor a valor, y lo que no se reconoce vuelve a lo de siempre', () => {
    const saved = { days: 'month', mode: 'free', server: 'Tal Kasha', count: 40 }
    expect(planOf(saved)).toEqual(saved)
    for (const broken of [null, 'x', { days: 'toString', mode: 'x', server: 3, count: 0 }]) {
      expect(planOf(broken)).toEqual(DEFAULT_PLAN)
    }
    expect(planOf({ days: ['2027-01-08', '2027-02-30', 4] }).days).toEqual(['2027-01-08'])
    expect(planOf({ count: 5000.7 }).count).toBe(999)
  })
})

describe('los días', () => {
  it('se cuentan desde hoy, sin pasar del último que se sabe', () => {
    expect(planDates(plan({ days: 'today' }), TODAY, LAST)).toEqual([TODAY])
    expect(planDates(plan({ days: 'week' }), TODAY, LAST)).toHaveLength(7)
    expect(planDates(plan({ days: 'month' }), TODAY, LAST).at(-1)).toBe('2027-01-26')
    expect(planDates(plan({ days: 'week' }), TODAY, '2026-12-30')).toHaveLength(3)
  })

  it('los elegidos van en orden y sin los que ya pasaron', () => {
    const days = ['2027-01-08', '2026-12-20', '2026-12-29', '2027-01-08']
    expect(planDates(plan({ days }), TODAY, LAST)).toEqual(['2026-12-29', '2027-01-08'])
  })

  it('se ponen y se quitan', () => {
    expect(toggleDay(['2026-12-30'], '2026-12-29')).toEqual(['2026-12-29', '2026-12-30'])
    expect(toggleDay(['2026-12-29', '2026-12-30'], '2026-12-29')).toEqual(['2026-12-30'])
  })
})

describe('las cantidades', () => {
  const who = (server: string | null, isDefault = false) => ({ server, isDefault })
  const teams = teamsOf([
    who('Draconiros'),
    who('Tal Kasha', true),
    who(null),
    who('Tal Kasha'),
    who('Tal Kasha'),
  ])

  it('los servidores son los de los personajes, primero el del predeterminado', () => {
    expect(teams).toEqual([
      { name: 'Tal Kasha', characters: 3 },
      { name: 'Draconiros', characters: 1 },
    ])
    expect(teamOf(teams, 'Draconiros')?.characters).toBe(1)
    // Un servidor en el que ya no queda nadie.
    expect(teamOf(teams, 'Rafal')?.name).toBe('Tal Kasha')
  })

  it.each([
    ['un personaje, una', { mode: 'one', count: 40 }, 1],
    ['un servidor, una por personaje', { mode: 'server' }, 3],
    ['el servidor elegido', { mode: 'server', server: 'Draconiros' }, 1],
    ['libre, las escritas aunque haya menos personajes', { mode: 'free', count: 40 }, 40],
  ])('%s', (_, over, times) => {
    expect(timesOf(plan(over), teams)).toBe(times)
  })

  it('sin personajes con servidor se cuenta uno', () => {
    expect(timesOf(plan({ mode: 'server' }), teamsOf([who(null)]))).toBe(1)
  })
})

it('suma lo de cada día por objeto, en el orden en que hace falta', () => {
  const day = (date: string, item: string, quantity: number): AlmanaxDay => ({
    date,
    item,
    quantity,
    type: 'Botín',
    group: 'botin',
    bonus: '',
    icon: null,
    kamas: 0,
  })
  const days = [
    day('2026-12-28', 'Arroz', 40),
    day('2026-12-29', 'Toalla de playa', 6),
    day('2027-01-08', 'Arroz', 5),
  ]
  expect(offeringsOf(days, 40)).toEqual([
    { item: 'Arroz', icon: null, total: 1800, dates: ['2026-12-28', '2027-01-08'] },
    { item: 'Toalla de playa', icon: null, total: 240, dates: ['2026-12-29'] },
  ])
})
