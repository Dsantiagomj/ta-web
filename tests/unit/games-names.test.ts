import { describe, expect, it } from 'vitest'

import { suggest } from '@/components/games/suggest'

const names = ['Larva azul', 'Shin Larva', 'Jalató Real', 'Jalató', 'Fab’huritu na', 'Milubo']

describe('los nombres que se sugieren', () => {
  it('salen desde la segunda letra, sin mirar tildes ni mayúsculas', () => {
    expect(suggest(names, 'j', [])).toEqual([])
    expect(suggest(names, 'JALATO', [])).toEqual(['Jalató', 'Jalató Real'])
  })

  it('primero los que empiezan así, y de esos el más corto', () => {
    expect(suggest(names, 'lar', [])).toEqual(['Larva azul', 'Shin Larva'])
  })

  it('un signo no estorba y un nombre ya fallado no vuelve a salir', () => {
    expect(suggest(names, 'fab huritu', [])).toEqual(['Fab’huritu na'])
    expect(suggest(names, 'jalat', ['Jalató'])).toEqual(['Jalató Real'])
  })

  it('son cinco como mucho', () => {
    const many = Array.from({ length: 9 }, (_, at) => `Tofu ${'x'.repeat(at)}`)
    expect(suggest(many, 'tofu', [])).toHaveLength(5)
  })
})
