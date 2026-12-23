import { describe, expect, it } from 'vitest'

import { parseState } from '@/lib/planner/client/logic'
import { missingRows, shopListText, shoppingList } from '@/lib/planner/client/shopping'
import type { PlannerData, PlannerNeed, Route } from '@/lib/planner/types'

// La parte pura de la lista de compras (PREM-11): lo que piden las misiones que quedan en la
// ruta, sumado, en el orden de la ruta, y el texto de «Copiar lo que falta».

const quest = (id: number, needs: PlannerNeed[]) => ({
  id,
  title: `Misión ${id}`,
  slug: `mision-${id}`,
  level: id,
  zone: 'Amakna',
  npc: null,
  x: null,
  y: null,
  giver: null,
  prereqs: [],
  dungeons: [],
  needs,
})

const item = (id: number, name: string) => ({ id, name, icon: null })

const build = (needs: Record<number, PlannerNeed[]>): PlannerData => ({
  dofus: [],
  quests: Object.fromEntries(Object.entries(needs).map(([id, n]) => [id, quest(Number(id), n)])),
  dungeons: {},
  items: {
    '10': item(10, 'Cuerda'),
    '11': item(11, 'Anillo'),
    '12': item(12, 'Pluma'),
  },
})

const route = (...stops: number[][]): Route => ({
  stops: stops.map((ids) => ({
    kind: 'zone' as const,
    zone: 'Amakna',
    quests: ids.map((id) => ({ id, dofus: [] })),
  })),
  total: stops.flat().length,
  saved: 0,
})

describe('shoppingList', () => {
  it('suma lo que se gasta y sigue el orden de la ruta: cada objeto con la primera parada que lo pide', () => {
    const data = build({
      1: [
        { item: 10, quantity: 2 },
        { item: 11, quantity: 1 },
      ],
      2: [{ item: 12, quantity: 1 }],
      3: [{ item: 10, quantity: 3 }],
    })
    const rows = shoppingList(data, route([1], [2, 3]), {})
    expect(rows.map((r) => [r.item.name, r.total, r.stop])).toEqual([
      ['Cuerda', 5, 0],
      ['Anillo', 1, 0],
      ['Pluma', 1, 1],
    ])
    expect(rows[0]!.uses).toEqual([
      { quest: 1, quantity: 2, stop: 0 },
      { quest: 3, quantity: 3, stop: 1 },
    ])
  })

  it('un objeto que solo hay que tener toma lo que pida la misión que más pide', () => {
    const data = build({
      1: [{ item: 11, quantity: 2, held: true }],
      2: [{ item: 11, quantity: 5, held: true }],
      3: [{ item: 11, quantity: 1, held: true }],
    })
    expect(shoppingList(data, route([1, 2, 3]), {})[0]!.total).toBe(5)
  })

  it('sin cantidad en ninguna petición el total es null y cuenta como uno para tenerlo', () => {
    const data = build({ 1: [{ item: 12, quantity: null, detail: 'opcional' }] })
    const [row] = shoppingList(data, route([1]), {})
    expect(row).toMatchObject({ total: null, need: 1, have: 0, details: ['opcional'] })
    const [got] = shoppingList(data, route([1]), { '12': 4 })
    expect(got).toMatchObject({ have: 1 })
    expect(missingRows([got!])).toEqual([])
  })

  it('una petición con cantidad y otra sin: el total son las que dicen cuánto', () => {
    const data = build({
      1: [{ item: 10, quantity: 2 }],
      2: [{ item: 10, quantity: null }],
    })
    expect(shoppingList(data, route([1, 2]), {})[0]!.total).toBe(2)
  })

  it('solo cuentan las misiones que están en la ruta', () => {
    const data = build({ 1: [{ item: 10, quantity: 1 }], 2: [{ item: 11, quantity: 1 }] })
    expect(shoppingList(data, route([1]), {}).map((r) => r.item.id)).toEqual([10])
    expect(shoppingList(data, route(), {})).toEqual([])
  })

  it('lo que se tiene no pasa del total y un objeto que no está en el catálogo se salta', () => {
    const data = build({
      1: [
        { item: 10, quantity: 3 },
        { item: 99, quantity: 1 },
      ],
    })
    const rows = shoppingList(data, route([1]), { '10': 8 })
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ have: 3, total: 3 })
    expect(missingRows(rows)).toEqual([])
  })

  it('junta los detalles distintos', () => {
    const data = build({
      1: [{ item: 10, quantity: 1, detail: 'receta' }],
      2: [{ item: 10, quantity: 1, detail: 'receta' }],
      3: [{ item: 10, quantity: 1, detail: 'opcional' }],
    })
    expect(shoppingList(data, route([1, 2, 3]), {})[0]!.details).toEqual(['receta', 'opcional'])
  })
})

describe('shopListText', () => {
  const data = build({
    1: [
      { item: 10, quantity: 5 },
      { item: 11, quantity: null },
      { item: 12, quantity: 2 },
    ],
  })
  const rows = shoppingList(data, route([1]), { '10': 2, '12': 2 })

  it('lo que falta, una línea por objeto, sin número si no hay cantidad', () => {
    expect(shopListText(rows, null)).toBe('Lista de compras\n3 × Cuerda\nAnillo')
  })

  it('con personaje, «de <personaje>»', () => {
    expect(shopListText(rows, 'Lin').split('\n')[0]).toBe('Lista de compras de Lin')
  })
})

describe('parseState y lo que se tiene', () => {
  it('lo guardado sin owned sigue cargando, con owned vacío', () => {
    expect(parseState('{"picks":["a"],"runs":["1@2"]}')).toEqual({
      picks: ['a'],
      runs: ['1@2'],
      owned: {},
      dungeons: [],
    })
  })

  it('solo guarda enteros positivos', () => {
    const state = parseState(
      JSON.stringify({ owned: { '1': 3, '2': 0, '3': -1, '4': 1.5, '5': '2', '6': null, '7': 9 } }),
    )
    expect(state.owned).toEqual({ '1': 3, '7': 9 })
  })

  it('un owned que no es un objeto vale como vacío', () => {
    expect(parseState('{"owned":[1,2]}').owned).toEqual({})
    expect(parseState('{"owned":5}').owned).toEqual({})
  })
})
