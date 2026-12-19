import { describe, expect, it } from 'vitest'

import {
  dofusLeft,
  doneInPicked,
  emptyState,
  joinList,
  leftLabel,
  mergePicks,
  parseState,
  plannerKey,
  runId,
  shortDungeon,
  summaryParts,
} from '@/lib/planner/client/logic'
import type { PlannerData } from '@/lib/planner/types'

const quest = (id: number) => ({
  id,
  title: `Misión ${id}`,
  slug: `mision-${id}`,
  level: 10,
  zone: null,
  npc: null,
  x: null,
  y: null,
  giver: null,
  prereqs: [],
  dungeons: [],
  needs: [],
})

const data: PlannerData = {
  dofus: [
    { slug: 'a', name: 'A', egg: null, rows: [[1], [2, 3], [4]], dungeons: [] },
    { slug: 'b', name: 'B', egg: null, rows: [[4], [5]], dungeons: [] },
  ],
  quests: Object.fromEntries([1, 2, 3, 4, 5].map((id) => [String(id), quest(id)])),
  dungeons: {},
  items: {},
}

describe('plannerKey', () => {
  it('guarda por personaje, o en la clave suelta sin personajes', () => {
    expect(plannerKey('abc')).toBe('ta-web:planner:abc')
    expect(plannerKey(undefined)).toBe('ta-web:planner')
    expect(plannerKey(null)).toBe('ta-web:planner')
  })
})

describe('parseState', () => {
  it('lee los Dofus y las pasadas; lo roto vale como vacío', () => {
    expect(parseState('{"picks":["a","b"],"runs":["1+2@7"]}')).toEqual({
      picks: ['a', 'b'],
      runs: ['1+2@7'],
      owned: {},
      dungeons: [],
    })
    for (const bad of [null, '', 'no json', '[]', '{"picks":3}', '{"picks":[1,"a"]}']) {
      const state = parseState(bad)
      expect(state.runs).toEqual([])
      expect(state.picks.every((p) => typeof p === 'string')).toBe(true)
    }
    expect(parseState('{"picks":[1,"a"]}').picks).toEqual(['a'])
  })
  it('lee las mazmorras de «Antes de empezar» hechas; lo guardado sin ellas vale como vacío', () => {
    expect(parseState('{"picks":["a"],"dungeons":["4-5","9"]}').dungeons).toEqual(['4-5', '9'])
    expect(parseState('{"picks":["a"],"runs":[]}').dungeons).toEqual([])
    expect(parseState('{"dungeons":["9",3,null]}').dungeons).toEqual(['9'])
    expect(parseState('{"dungeons":"9"}').dungeons).toEqual([])
    expect(emptyState().dungeons).toEqual([])
  })
})

describe('mergePicks', () => {
  it('?dofus= añade el Dofus al final si es de una guía publicada', () => {
    expect(mergePicks(['a'], 'b', ['a', 'b'])).toEqual(['a', 'b'])
  })
  it('no repite uno ya elegido ni añade un slug desconocido', () => {
    const picks = ['a']
    expect(mergePicks(picks, 'a', ['a', 'b'])).toBe(picks)
    expect(mergePicks(picks, 'zzz', ['a', 'b'])).toBe(picks)
    expect(mergePicks(picks, null, ['a', 'b'])).toBe(picks)
  })
})

describe('dofusLeft y leftLabel', () => {
  it('una fila de alternativas está hecha con cualquiera', () => {
    const done = (id: number) => id === 3 || id === 1
    expect(dofusLeft(data.dofus[0]!.rows, done)).toEqual({ rows: 3, left: 1 })
  })
  it('«Te faltan N de M» o «Completo»', () => {
    expect(leftLabel({ rows: 3, left: 1 })).toBe('Te faltan 1 de 3')
    expect(leftLabel({ rows: 3, left: 0 })).toBe('Completo')
  })
  it('un Dofus sin misiones (un paso a paso) no dice nada', () => {
    expect(leftLabel({ rows: 0, left: 0 })).toBe('')
  })
})

describe('doneInPicked', () => {
  it('las hechas de los Dofus elegidos, sin repetir las que dos piden', () => {
    const done = (id: number) => [2, 4, 5].includes(id)
    expect(doneInPicked(data, ['a', 'b'], done)).toEqual([2, 4, 5])
    expect(doneInPicked(data, ['b'], done)).toEqual([4, 5])
    expect(doneInPicked(data, [], done)).toEqual([])
  })
})

describe('textos', () => {
  it('«A, B y C»', () => {
    expect(joinList([])).toBe('')
    expect(joinList(['A'])).toBe('A')
    expect(joinList(['A', 'B'])).toBe('A y B')
    expect(joinList(['A', 'B', 'C'])).toBe('A, B y C')
  })
  it('el resumen, en singular y plural, con lo ahorrado solo si hay', () => {
    expect(summaryParts({ total: 7, stops: 3, saved: 2 })).toEqual({
      quests: '7 misiones',
      stops: '3 paradas',
      saved: '2 pasadas',
    })
    expect(summaryParts({ total: 1, stops: 1, saved: 1 })).toEqual({
      quests: '1 misión',
      stops: '1 parada',
      saved: '1 pasada',
    })
    expect(summaryParts({ total: 4, stops: 2, saved: 0 }).saved).toBeNull()
  })
  it('con mazmorras de «Antes de empezar», suma su cifra con plural; sin ellas, igual que antes', () => {
    const base = summaryParts({ total: 7, stops: 3, saved: 0 })
    expect('dungeons' in base).toBe(false)
    expect('dungeons' in summaryParts({ total: 7, stops: 3, saved: 0, dungeons: 0 })).toBe(false)
    expect(summaryParts({ total: 7, stops: 4, saved: 0, dungeons: 2 }).dungeons).toBe('2 mazmorras')
    expect(summaryParts({ total: 1, stops: 2, saved: 0, dungeons: 1 }).dungeons).toBe('1 mazmorra')
  })
  it('el nombre corto de una mazmorra', () => {
    expect(shortDungeon('Mazmorra del Bwork')).toBe('Bwork')
    expect(shortDungeon('Mazmorra de la Mansión')).toBe('Mansión')
    expect(shortDungeon('Mazmorra de los Gelatinas')).toBe('Gelatinas')
    expect(shortDungeon('Guarida Kwak')).toBe('Guarida Kwak')
  })
  it('la marca de una mazmorra hecha no depende del orden de las misiones', () => {
    expect(runId([5, 2, 9], 7)).toBe('2+5+9@7')
    expect(runId([9, 5, 2], 7)).toBe('2+5+9@7')
  })
})
