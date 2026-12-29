import { describe, expect, it } from 'vitest'

import { chainRows, chainWindow, questChain } from '@/lib/achievements/chain'

const row = (...ids: number[]) => ({
  name: ids.length > 1 ? 'La misión de clase' : '',
  quests: ids.map((id) => ({ id, name: `Misión ${id}` })),
})

describe('chainRows', () => {
  it('sin vías, todas las filas y el lugar de la misión', () => {
    const rows = [row(1), row(2, 3), row(4)]
    expect(chainRows(rows, [], 3)).toEqual({ rows, index: 1 })
    expect(chainRows(rows, [], 9)).toBeNull()
  })

  it('en una vía, las comunes y las de esa vía', () => {
    const rows = [row(1), row(2, 3), row(4, 5)]
    const chain = chainRows(rows, ['Traidor', 'No traidor'], 5)!
    expect(chain.rows.map(({ quests }) => quests.map((quest) => quest.id))).toEqual([[1], [3], [5]])
    expect(chain.index).toBe(2)
    // La común no elige vía: las que se reparten siguen juntas.
    expect(chainRows(rows, ['Traidor', 'No traidor'], 1)).toEqual({ rows, index: 0 })
  })
})

describe('chainWindow', () => {
  const rows = ['a', 'b', 'c', 'd', 'e', 'f', 'g']

  it('la anterior, la suya y las que siguen, cinco como mucho', () => {
    expect(chainWindow(rows, 0)).toEqual({ rows: ['a', 'b', 'c', 'd', 'e'], index: 0 })
    expect(chainWindow(rows, 2)).toEqual({ rows: ['b', 'c', 'd', 'e', 'f'], index: 1 })
  })

  it('al final del logro, las cinco últimas; con menos, todas', () => {
    expect(chainWindow(rows, 6)).toEqual({ rows: ['c', 'd', 'e', 'f', 'g'], index: 4 })
    expect(chainWindow(['a', 'b'], 1)).toEqual({ rows: ['a', 'b'], index: 1 })
  })
})

describe('questChain', () => {
  it('enlaza las que tienen guía publicada, menos la de esta página', () => {
    const guides = new Map([1, 2, 4].map((id) => [id, { slug: `guia-${id}` }]))
    expect(questChain({ rows: [row(1), row(2), row(3), row(4, 5)], index: 1 }, guides)).toEqual({
      quests: [
        { title: 'Misión 1', href: '/guia-1' },
        { title: 'Misión 2' },
        { title: 'Misión 3' },
        { title: 'La misión de clase', href: '/guia-4' },
      ],
      current: 1,
    })
  })
})
