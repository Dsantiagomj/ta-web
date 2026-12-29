import { describe, expect, it } from 'vitest'

import { bossFigure } from '@/lib/dofus-guides/places'
import { isShared, sharedDungeons } from '@/lib/dofus-guides/shared-dungeons'

// Las mazmorras que piden varios Dofus a la vez (src/lib/dofus-guides/shared-dungeons.ts).

const nidas = { id: 1, name: 'Rey Nidas', figure: '/nidas.avif' }
const fraktal = { id: 2, name: 'Fraktal' }
const meno = { id: 3, name: 'Capitán Meno' }

describe('sharedDungeons', () => {
  it('solo las que piden dos Dofus o más, con quién las pide en el orden de Torre', () => {
    expect(
      sharedDungeons([
        { slug: 'nebuloso', dungeons: [fraktal, nidas] },
        { slug: 'marfil', dungeons: [meno, nidas] },
      ]),
    ).toEqual([{ ...nidas, dofus: ['nebuloso', 'marfil'] }])
  })

  it('la que un Dofus pide dos veces cuenta una', () => {
    expect(sharedDungeons([{ slug: 'ocre', dungeons: [nidas, nidas] }])).toEqual([])
  })

  it('primero las que piden más Dofus', () => {
    const shared = sharedDungeons([
      { slug: 'nebuloso', dungeons: [fraktal, nidas] },
      { slug: 'ebano', dungeons: [fraktal, nidas] },
      { slug: 'marfil', dungeons: [nidas] },
    ])
    expect(shared.map(({ name }) => name)).toEqual(['Rey Nidas', 'Fraktal'])
  })
})

describe('isShared', () => {
  it('hacen falta dos de los elegidos', () => {
    const dungeon = { dofus: ['nebuloso', 'ebano', 'marfil'] }
    expect(isShared(dungeon, new Set(['nebuloso', 'marfil']))).toBe(true)
    expect(isShared(dungeon, new Set(['nebuloso', 'ocre']))).toBe(false)
    expect(isShared(dungeon, new Set())).toBe(false)
  })
})

describe('bossFigure', () => {
  it('el jefe dibujado para la página, por su ID de DofusDB', () => {
    expect(bossFigure(3648)).toBe('/img/dofus/jefe-3648.avif')
    expect(bossFigure(1)).toBeUndefined()
  })
})
