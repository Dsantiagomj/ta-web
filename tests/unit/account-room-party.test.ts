import { describe, expect, it } from 'vitest'

import { PARTY_MAX, partyOf } from '@/components/members/room/party'

// Quién sale en la sala de la cuenta: con quien juegas, el principal y los últimos usados, hasta
// ocho, que es lo que cabe en un grupo de Dofus.
const people = (total: number) => Array.from({ length: total }, (_, n) => ({ id: `p${n}` }))
const ids = (party: ReturnType<typeof partyOf>) => party.shown.map(({ id }) => id)

describe('partyOf', () => {
  it('caben los de un grupo de Dofus', () => {
    expect(PARTY_MAX).toBe(8)
  })

  it('sin personajes no sale nadie, y con uno sale ese', () => {
    expect(partyOf([], null, [])).toEqual({ shown: [], rest: 0 })
    expect(partyOf(people(1), 'p0', [])).toEqual({ shown: [{ id: 'p0' }], rest: 0 })
  })

  it('primero el activo, luego el principal, los últimos usados y los demás en su orden', () => {
    expect(ids(partyOf(people(6), 'p4', ['p4', 'p5', 'p2']))).toEqual([
      'p4',
      'p0',
      'p5',
      'p2',
      'p1',
      'p3',
    ])
  })

  it('con 99, ocho: el principal y los últimos usados siempre están', () => {
    const recent = ['p90', 'p80', 'p70', 'p60', 'p50', 'p40', 'p30', 'p20']
    const party = partyOf(people(99), 'p90', recent)
    expect(ids(party)).toEqual(['p90', 'p0', 'p80', 'p70', 'p60', 'p50', 'p40', 'p30'])
    expect(party.rest).toBe(91)
  })

  it('un navegador que no sabe nada enseña los primeros de la cuenta', () => {
    expect(ids(partyOf(people(10), null, []))).toEqual(people(8).map(({ id }) => id))
  })

  it('no repite a nadie ni inventa al que ya no está', () => {
    expect(ids(partyOf(people(3), 'p0', ['p0', 'borrado', 'p2', 'p2']))).toEqual(['p0', 'p2', 'p1'])
    expect(ids(partyOf(people(2), 'borrado', []))).toEqual(['p0', 'p1'])
  })
})
