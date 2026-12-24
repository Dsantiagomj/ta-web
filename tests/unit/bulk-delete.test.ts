import { describe, expect, it } from 'vitest'

import { removableTogether } from '@/collections/bulk-delete'

// Qué páginas de una selección se borran juntas (src/collections/bulk-delete.ts).
describe('removableTogether', () => {
  const inside = [
    { child: 2, parent: 1 },
    { child: 3, parent: 2 },
    { child: 4, parent: 1 },
  ]

  it('todas, si no queda ninguna de dentro fuera', () => {
    expect(removableTogether([1, 2, 3, 4], inside)).toEqual([1, 2, 3, 4])
  })

  it('una de dentro que se queda deja también las que la llevan dentro', () => {
    expect(removableTogether([1, 2, 4], inside)).toEqual([4])
    expect(removableTogether([1, 2, 3, 4], inside, [3])).toEqual([4])
  })

  it('una dentro de la otra y al revés no se quedan atascadas', () => {
    const loop = [
      { child: 1, parent: 2 },
      { child: 2, parent: 1 },
    ]
    expect(removableTogether([1, 2], loop)).toEqual([1, 2])
    expect(removableTogether([1], loop)).toEqual([])
  })
})
