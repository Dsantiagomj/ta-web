import { describe, expect, it } from 'vitest'

import type { DofusDbClient } from '@/lib/dofusdb/client'
import { itemContainsPattern } from '@/lib/dofusdb/item-match'
import {
  ITEM_SEARCH_LIMIT,
  MIN_ITEM_SEARCH_LETTERS,
  searchDofusDbItems,
  searchDofusDbItemsPage,
} from '@/lib/dofusdb/item-search'
import type { RawItem } from '@/lib/dofusdb/types'

describe('itemContainsPattern', () => {
  const matches = (query: string, name: string) =>
    new RegExp(itemContainsPattern(query), 'i').test(name)

  it('casa el nombre que lo contiene, sin mirar mayúsculas ni tildes', () => {
    expect(matches('rojiva', 'Piel de Rojiva')).toBe(true)
    expect(matches('ROJIVA', 'Piel de Rojiva')).toBe(true)
    expect(matches('rójiva', 'Piel de Rojiva')).toBe(true)
    expect(matches('canon', 'Cañón de prueba')).toBe(true)
    expect(matches('cañon', 'Canon de prueba')).toBe(true)
    expect(matches('rojiva', 'Piel de Bulbo')).toBe(false)
  })

  it('toma los signos de una expresión regular como texto', () => {
    expect(matches('(2.5', 'Poción (2.5 litros)')).toBe(true)
    expect(matches('a.c', 'abc')).toBe(false)
  })

  it('con varias palabras exige todas, en cualquier orden: DofusDB ya filtra por todas', () => {
    expect(matches('piel de rojiva', 'Piel de Rojiva')).toBe(true)
    expect(matches('rojiva piel', 'Piel de Rojiva')).toBe(true)
    expect(matches('piel rojiva', 'Piel de larva azul')).toBe(false)
    expect(matches('anillo pío', 'Anillo de Pio')).toBe(true)
  })
})

const RAW: RawItem[] = [
  {
    id: 1,
    name: { es: 'Piel de Rojiva' },
    level: 60,
    iconId: 11,
    type: { name: { es: 'Recurso' } },
  },
  { id: 2, name: { es: 'Rojiva' }, level: 1, iconId: 12, type: { name: { es: 'Recurso' } } },
  { id: 3, name: { es: 'Cola de Rojiva' }, level: 75, iconId: null, type: null },
  { id: 4, name: { es: 'Rojiva pequeña' }, level: 5, iconId: 14 },
  { id: 5, name: { es: 'Capa del Rojivo' }, level: 20, iconId: 15 },
  { id: 6, name: { es: 'Escudo de Rójiva' }, level: 90, iconId: 16 },
]

/** Un DofusDB falso: filtra RAW con el regex que le llega y apunta lo que le piden. */
function fakeClient(rows: RawItem[] = RAW) {
  const asked: Record<string, string | number>[] = []
  const client: DofusDbClient = {
    fetchAll: async () => {
      throw new Error('no se recorre ninguna colección')
    },
    fetchByIds: async () => {
      throw new Error('buscar no pide por ID')
    },
    fetchWhere: async <T>(collection: string, query: Record<string, string | number>) => {
      expect(collection).toBe('items')
      asked.push(query)
      const pattern = new RegExp(String(query['name.es[$regex]']), 'i')
      // Como DofusDB: una sola página de 50 filas, sin orden.
      return rows.filter((row) => pattern.test(row.name?.es ?? '')).slice(0, 50) as T[]
    },
  }
  return { client, asked }
}

describe('searchDofusDbItems', () => {
  it('no pregunta a DofusDB con menos letras de las necesarias', async () => {
    const { client, asked } = fakeClient()
    expect(MIN_ITEM_SEARCH_LETTERS).toBe(3)
    expect(await searchDofusDbItems(client, 'ro')).toEqual([])
    expect(await searchDofusDbItems(client, '  ')).toEqual([])
    expect(await searchDofusDbItems(client, '… .')).toEqual([])
    expect(asked).toEqual([])
  })

  it('encuentra por el nombre en español, sin mayúsculas ni tildes, y dice qué es cada uno', async () => {
    const { client } = fakeClient()
    const found = await searchDofusDbItems(client, 'PIEL DE ROJIVA')
    expect(found).toEqual([
      { dofusId: 1, name: 'Piel de Rojiva', level: 60, type: 'Recurso', iconId: 11 },
    ])
    const accents = await searchDofusDbItems(client, 'rojiva')
    expect(accents.map((item) => item.dofusId)).toContain(6)
  })

  it('exige todas las palabras, en cualquier orden', async () => {
    const { client } = fakeClient()
    const found = await searchDofusDbItems(client, 'rojiva cola')
    expect(found.map((item) => item.dofusId)).toEqual([3])
  })

  it('pone antes el nombre exacto, luego los que empiezan así y luego el resto', async () => {
    const { client } = fakeClient()
    const found = await searchDofusDbItems(client, 'rojiva')
    expect(found.map((item) => item.name)).toEqual([
      'Rojiva',
      'Rojiva pequeña',
      'Cola de Rojiva',
      'Escudo de Rójiva',
      'Piel de Rojiva',
    ])
  })

  it('pide a DofusDB el nombre exacto aparte, para que no lo tape un recuento largo', async () => {
    const many: RawItem[] = Array.from({ length: 60 }, (_, index) => ({
      id: 100 + index,
      name: { es: `Pieza de trébol ${index}` },
    }))
    const exact: RawItem = { id: 999, name: { es: 'Trébol' }, level: 1, iconId: 3 }
    const asked: string[] = []
    const client: DofusDbClient = {
      fetchAll: async () => [],
      fetchByIds: async () => [],
      fetchWhere: async <T>(_: string, query: Record<string, string | number>) => {
        const pattern = String(query['name.es[$regex]'])
        asked.push(pattern)
        // La búsqueda amplia llena su página de 50 con otras piezas y deja fuera «Trébol».
        return (pattern.startsWith('^') ? [exact] : many.slice(0, 50)) as T[]
      },
    }
    const found = await searchDofusDbItems(client, 'trébol')
    expect(asked).toHaveLength(2)
    expect(found[0]).toMatchObject({ dofusId: 999, name: 'Trébol' })
  })

  it('no repite un objeto que sale en las dos búsquedas y corta en el tope', async () => {
    const rows: RawItem[] = Array.from({ length: 40 }, (_, index) => ({
      id: 200 + index,
      name: { es: `Hoja ${String(index).padStart(2, '0')}` },
    }))
    const { client } = fakeClient([...rows, { id: 300, name: { es: 'Hoja' } }])
    const found = await searchDofusDbItems(client, 'hoja')
    expect(ITEM_SEARCH_LIMIT).toBe(20)
    expect(found).toHaveLength(ITEM_SEARCH_LIMIT)
    expect(new Set(found.map((item) => item.dofusId)).size).toBe(ITEM_SEARCH_LIMIT)
    expect(found[0]?.name).toBe('Hoja')
    const few = await searchDofusDbItems(client, 'hoja', 3)
    expect(few).toHaveLength(3)
  })

  it('encuentra el objeto aunque su primera palabra sea común: DofusDB filtra por todas', async () => {
    const rings: RawItem[] = Array.from({ length: 60 }, (_, index) => ({
      id: 400 + index,
      name: { es: `Anillo ${String(index).padStart(2, '0')}` },
    }))
    const { client } = fakeClient([...rings, { id: 500, name: { es: 'Anillo de Pío' } }])
    const found = await searchDofusDbItems(client, 'anillo pio')
    expect(found.map((item) => item.dofusId)).toEqual([500])
  })

  it('avisa de que hay más cuando DofusDB llega con la página llena', async () => {
    const skins: RawItem[] = Array.from({ length: 60 }, (_, index) => ({
      id: 600 + index,
      name: { es: `Piel ${String(index).padStart(2, '0')}` },
    }))
    const { client } = fakeClient(skins)
    expect(await searchDofusDbItemsPage(client, 'piel')).toMatchObject({ more: true })
    expect(await searchDofusDbItemsPage(client, 'piel 05')).toMatchObject({ more: false })
    const { client: few } = fakeClient()
    expect(await searchDofusDbItemsPage(few, 'ro')).toEqual({ items: [], more: false })
  })

  it('el nivel y el icono que DofusDB no da salen vacíos, no inventados', async () => {
    const { client } = fakeClient()
    const [cola] = await searchDofusDbItems(client, 'cola de rojiva')
    expect(cola).toEqual({
      dofusId: 3,
      name: 'Cola de Rojiva',
      level: 75,
      type: null,
      iconId: null,
    })
  })
})
