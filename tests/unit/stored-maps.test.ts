import { describe, expect, it } from 'vitest'

import { restoreMaps, storeMaps } from '@/lib/site/stored-maps'

const KEYS = ['givers', 'items'] as const
interface Data {
  name: string
  givers: Map<number, string>
  items?: ReadonlyMap<string, { id: number }>
}
const data: Data = {
  name: 'x',
  givers: new Map([[7, 'Otomai']]),
  items: new Map([['ginseng', { id: 1 }]]),
}

describe('los mapas de una lectura en la caché, que guarda JSON', () => {
  it('van como pares y vuelven iguales', () => {
    const stored = storeMaps(data, KEYS)
    expect(stored).toEqual({ name: 'x', givers: [[7, 'Otomai']], items: [['ginseng', { id: 1 }]] })
    expect(restoreMaps<Data, 'givers' | 'items'>(JSON.parse(JSON.stringify(stored)), KEYS)).toEqual(
      data,
    )
  })

  it('uno que no está es un mapa vacío, al guardar y al leer', () => {
    expect(storeMaps<Data, 'items'>({ name: 'x', givers: new Map() }, ['items']).items).toEqual([])
    const old = { name: 'x', givers: new Map() } as never
    expect(restoreMaps<Data, 'items'>(old, ['items']).items).toEqual(new Map())
  })
})
