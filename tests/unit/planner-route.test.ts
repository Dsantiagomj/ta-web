import { describe, expect, it } from 'vitest'

import { planRoute } from '@/lib/planner/route'
import type { PlannerData, PlannerQuest, Route } from '@/lib/planner/types'

type QuestSpec = Partial<PlannerQuest> & { id: number }

/** Arma un PlannerData mínimo: cada misión es nivel 1, sin zona, sin requisitos ni mazmorras. */
function build(quests: QuestSpec[], dofus: Array<{ slug: string; rows: number[][] }>): PlannerData {
  const map: PlannerData['quests'] = {}
  for (const q of quests) {
    map[String(q.id)] = {
      title: `Misión ${q.id}`,
      slug: null,
      level: 1,
      zone: null,
      npc: null,
      x: null,
      y: null,
      giver: null,
      prereqs: [],
      dungeons: [],
      needs: [],
      ...q,
    }
  }
  return {
    dofus: dofus.map((d) => ({ ...d, name: d.slug, egg: null, dungeons: [] })),
    quests: map,
    dungeons: {},
    items: {},
  }
}

const none = () => false
const doneSet = (...ids: number[]) => {
  const set = new Set(ids)
  return (id: number) => set.has(id)
}

/** Resume la ruta: por parada, su tipo, zona y los IDs de misión en orden. */
function shape(route: Route) {
  return route.stops.map((s) =>
    s.kind === 'zone'
      ? { kind: s.kind, zone: s.zone, ids: s.quests.map((q) => q.id) }
      : { kind: s.kind, ids: s.quests.map((q) => q.id) },
  )
}
const allIds = (route: Route) => route.stops.flatMap((s) => s.quests.map((q) => q.id))

describe('planRoute', () => {
  it('solo planea las misiones que faltan', () => {
    const data = build([{ id: 1 }, { id: 2 }, { id: 3 }], [{ slug: 'a', rows: [[1], [2], [3]] }])
    const route = planRoute(data, ['a'], doneSet(2))
    expect(allIds(route).sort()).toEqual([1, 3])
    expect(route.total).toBe(2)
  })

  it('una fila de alternativas está hecha con cualquiera y planea la primera', () => {
    const data = build([{ id: 1 }, { id: 2 }], [{ slug: 'a', rows: [[1, 2]] }])
    expect(planRoute(data, ['a'], doneSet(2))).toEqual({ stops: [], total: 0, saved: 0 })
    expect(allIds(planRoute(data, ['a'], none))).toEqual([1])
  })

  it('un prerrequisito fuera de los Dofus entra como requisito y va antes de su dependiente', () => {
    const data = build(
      [
        { id: 10, level: 1, zone: 'Z', prereqs: [5, 6, 99] },
        { id: 5, level: 50, zone: 'Z' },
        { id: 6, level: 60, zone: 'Z' },
      ],
      [{ slug: 'a', rows: [[10]] }],
    )
    const route = planRoute(data, ['a'], doneSet(6))
    // El 6 ya está hecho y el 99 no existe: ninguno entra.
    expect(allIds(route)).toEqual([5, 10])
    const quests = route.stops.flatMap((s) => s.quests)
    expect(quests.find((q) => q.id === 5)?.dofus).toEqual([])
    expect(quests.find((q) => q.id === 10)?.dofus).toEqual(['a'])
    expect(route.total).toBe(2)
  })

  it('agrupa por zona y una misión sin lugar fijo se une a la parada en curso', () => {
    const data = build(
      [
        { id: 1, level: 1, zone: 'X' },
        { id: 2, level: 2, zone: null },
        { id: 3, level: 3, zone: 'Y' },
      ],
      [{ slug: 'a', rows: [[1], [2], [3]] }],
    )
    expect(shape(planRoute(data, ['a'], none))).toEqual([
      { kind: 'zone', zone: 'X', ids: [1, 2] },
      { kind: 'zone', zone: 'Y', ids: [3] },
    ])
  })

  it('al cambiar de zona va a la que encadena más misiones sin salir', () => {
    const data = build(
      [
        { id: 1, level: 1, zone: 'X' },
        { id: 2, level: 5, zone: 'Y' },
        { id: 3, level: 6, zone: 'Y', prereqs: [2] },
      ],
      [{ slug: 'a', rows: [[1], [2], [3]] }],
    )
    expect(shape(planRoute(data, ['a'], none))).toEqual([
      { kind: 'zone', zone: 'Y', ids: [2, 3] },
      { kind: 'zone', zone: 'X', ids: [1] },
    ])
  })

  it('con el mismo alcance va a la zona que puede terminar', () => {
    const data = build(
      [
        { id: 1, level: 1, zone: 'X' },
        { id: 2, level: 2, zone: 'X', prereqs: [3] },
        { id: 3, level: 5, zone: 'Y' },
      ],
      [{ slug: 'a', rows: [[1], [2], [3]] }],
    )
    // X y Y alcanzan 1, pero en X quedaría la 2 esperando: primero Y, que se termina.
    expect(shape(planRoute(data, ['a'], none))).toEqual([
      { kind: 'zone', zone: 'Y', ids: [3] },
      { kind: 'zone', zone: 'X', ids: [1, 2] },
    ])
  })

  it('un ciclo de prerrequisitos no cuelga y lista todas las misiones', () => {
    const data = build(
      [
        { id: 1, prereqs: [2] },
        { id: 2, prereqs: [1] },
      ],
      [{ slug: 'a', rows: [[1], [2]] }],
    )
    const route = planRoute(data, ['a'], none)
    expect(allIds(route).sort()).toEqual([1, 2])
    expect(route.total).toBe(2)
  })

  it('dos misiones independientes con la misma mazmorra forman una parada de mazmorras', () => {
    const data = build(
      [
        { id: 1, level: 1, zone: 'X', dungeons: [100] },
        { id: 2, level: 2, zone: 'X', dungeons: [100] },
      ],
      [{ slug: 'a', rows: [[1], [2]] }],
    )
    const route = planRoute(data, ['a'], none)
    expect(route.stops).toEqual([
      {
        kind: 'dungeons',
        quests: [
          { id: 1, dofus: ['a'] },
          { id: 2, dofus: ['a'] },
        ],
        runs: [{ dungeon: 100, quests: [1, 2] }],
      },
    ])
    expect(route.saved).toBe(1)
    expect(route.total).toBe(2)
  })

  it('una misión que es prerrequisito de la otra no forma pasada juntas', () => {
    const data = build(
      [
        { id: 1, level: 1, dungeons: [100] },
        { id: 2, level: 2, dungeons: [100], prereqs: [1] },
      ],
      [{ slug: 'a', rows: [[1], [2]] }],
    )
    const route = planRoute(data, ['a'], none)
    expect(route.stops.every((s) => s.kind === 'zone')).toBe(true)
    expect(allIds(route)).toEqual([1, 2])
    expect(route.saved).toBe(0)
  })

  it('dos pasadas que comparten una misión se juntan en un solo bloque', () => {
    const data = build(
      [
        { id: 1, level: 1, dungeons: [100] },
        { id: 2, level: 2, dungeons: [100, 200] },
        { id: 3, level: 3, dungeons: [200] },
      ],
      [{ slug: 'a', rows: [[1], [2], [3]] }],
    )
    const route = planRoute(data, ['a'], none)
    expect(route.stops).toHaveLength(1)
    const stop = route.stops[0]
    expect(stop.kind).toBe('dungeons')
    if (stop.kind !== 'dungeons') return
    expect(stop.quests.map((q) => q.id)).toEqual([1, 2, 3])
    expect(stop.runs).toEqual([
      { dungeon: 100, quests: [1, 2] },
      { dungeon: 200, quests: [2, 3] },
    ])
    expect(route.saved).toBe(2)
  })

  it('al juntar no mezcla misiones que dependen una de otra: la compartida sale de la pasada menor', () => {
    const data = build(
      [
        { id: 1, level: 1, dungeons: [100] },
        { id: 2, level: 2, dungeons: [100, 200] },
        { id: 3, level: 3, dungeons: [200], prereqs: [1] },
      ],
      [{ slug: 'a', rows: [[1], [2], [3]] }],
    )
    const route = planRoute(data, ['a'], none)
    expect(shape(route)).toEqual([
      { kind: 'dungeons', ids: [1, 2] },
      { kind: 'zone', zone: null, ids: [3] },
    ])
    expect(route.saved).toBe(1)
  })

  it('cada misión lista todos los Dofus elegidos que la piden, en el orden elegido', () => {
    const data = build(
      [{ id: 1 }, { id: 2 }],
      [
        { slug: 'a', rows: [[1]] },
        { slug: 'b', rows: [[1], [2]] },
        { slug: 'c', rows: [[2]] },
      ],
    )
    const route = planRoute(data, ['b', 'a'], none)
    const quests = route.stops.flatMap((s) => s.quests)
    expect(quests.find((q) => q.id === 1)?.dofus).toEqual(['b', 'a'])
    expect(quests.find((q) => q.id === 2)?.dofus).toEqual(['b'])
  })

  it('sin Dofus elegidos la ruta está vacía', () => {
    const data = build([{ id: 1 }], [{ slug: 'a', rows: [[1]] }])
    expect(planRoute(data, [], none)).toEqual({ stops: [], total: 0, saved: 0 })
  })

  it('es determinista y desempata por nivel y luego por id', () => {
    const data = build(
      [
        { id: 7, level: 3, zone: 'X' },
        { id: 3, level: 3, zone: 'X' },
        { id: 9, level: 1, zone: 'X' },
      ],
      [{ slug: 'a', rows: [[7], [3], [9]] }],
    )
    const route = planRoute(data, ['a'], none)
    expect(allIds(route)).toEqual([9, 3, 7])
    expect(planRoute(data, ['a'], none)).toEqual(route)
  })
})
