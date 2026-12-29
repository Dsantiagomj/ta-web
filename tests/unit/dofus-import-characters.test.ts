import { describe, expect, it } from 'vitest'

import { choicesFor } from '@/components/dofus-import/character-choices'
import type { Character } from '@/components/members/personaje/CharacterForm'

// «¿A qué personaje?» en «Importar desde Dofus»: con 1, con 8 y con 99.

const make = (count: number) =>
  Array.from(
    { length: count },
    (_, n) =>
      ({
        id: `p${n}`,
        name: `Personaje ${n}`,
        server: n % 2 ? 'Salar' : 'Dakal',
        breedId: n % 3 ? 11 : 21,
        gender: 'f',
        isDefault: n === 0,
      }) as Character,
  )
const none = { activeId: null, recent: [], query: '' }
const ids = (list: Character[]) => list.map(({ id }) => id)

describe('choicesFor', () => {
  it('con los que caben en un grupo salen todos', () => {
    expect(choicesFor(make(1), { ...none, picked: 'p0' }).shown).toHaveLength(1)
    expect(choicesFor(make(8), { ...none, picked: 'p0' }).shown).toHaveLength(8)
  })

  it('con 99, el activo, el principal y los últimos usados', () => {
    const { shown, total } = choicesFor(make(99), {
      ...none,
      picked: 'p40',
      activeId: 'p40',
      recent: ['p50', 'p60'],
    })
    expect(ids(shown).slice(0, 4)).toEqual(['p40', 'p0', 'p50', 'p60'])
    expect(shown).toHaveLength(8)
    expect(total).toBe(99)
  })

  it('el que se buscó y se eligió sale siempre, sin mover a los demás', () => {
    const { shown } = choicesFor(make(99), { ...none, picked: 'p90' })
    expect(ids(shown)).toEqual(['p0', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p90'])
  })

  it('busca por nombre, clase y servidor, y dice cuántos casan', () => {
    const search = (query: string) =>
      choicesFor(make(99), { ...none, picked: 'p0', query }) as {
        shown: Character[]
        total: number
      }
    expect(ids(search('personaje 98').shown)).toEqual(['p98'])
    expect(search('salar').total).toBe(49)
    expect(search('salar').shown).toHaveLength(8)
    expect(search('nadie')).toEqual({ shown: [], total: 0 })
  })
})
