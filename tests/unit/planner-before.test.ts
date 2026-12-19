import { describe, expect, it } from 'vitest'

import { beforeDungeons, splitBefore } from '@/lib/planner/client/before'
import type { PlannerData, PlannerDofusDungeon, PlannerQuest } from '@/lib/planner/types'

// «Antes de empezar» (PREM-10 S7, S3): las mazmorras que piden los Dofus elegidos en
// «Necesitarás» y que ninguna misión de los Dofus elegidos pide, ya sea en sus filas o en un
// prerrequisito.

const quest = (id: number, extra: Partial<PlannerQuest> = {}): PlannerQuest => ({
  id,
  title: `Misión ${id}`,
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
  ...extra,
})

const dungeon = (id: number, name: string, level: number | null) => ({
  id,
  name,
  boss: null,
  level,
})

type DofusSpec = { slug: string; rows?: number[][]; dungeons?: PlannerDofusDungeon[] }

const build = (dofus: DofusSpec[], quests: PlannerQuest[] = []): PlannerData => ({
  dofus: dofus.map((d) => ({
    slug: d.slug,
    name: d.slug,
    egg: null,
    rows: d.rows ?? [],
    dungeons: d.dungeons ?? [],
  })),
  quests: Object.fromEntries(quests.map((q) => [String(q.id), q])),
  dungeons: {
    '1': dungeon(1, 'Mazmorra del Bwork', 30),
    '2': dungeon(2, 'Mazmorra del Kwak', 10),
    '3': dungeon(3, 'Guarida Kwak', null),
    '4': dungeon(4, 'Malefíscof', 80),
    '5': dungeon(5, 'Fraktal', 115),
  },
  items: {},
})

const one = (id: number): PlannerDofusDungeon => ({ options: [{ dungeon: id }] })

describe('beforeDungeons', () => {
  it('una mazmorra que pide una misión de las filas del mismo Dofus no entra', () => {
    const data = build(
      [{ slug: 'a', rows: [[10]], dungeons: [one(1), one(2)] }],
      [quest(10, { dungeons: [1] })],
    )
    expect(beforeDungeons(data, ['a']).map((e) => e.key)).toEqual(['2'])
  })

  it('una que pide un prerrequisito (aunque sea de varios saltos) tampoco entra', () => {
    const data = build(
      [{ slug: 'a', rows: [[10]], dungeons: [one(1), one(2)] }],
      [
        quest(10, { prereqs: [11] }),
        quest(11, { prereqs: [12, 10] }),
        quest(12, { dungeons: [2] }),
      ],
    )
    expect(beforeDungeons(data, ['a']).map((e) => e.key)).toEqual(['1'])
  })

  it('la mazmorra que pide una misión de otro Dofus elegido tampoco entra: se hace con ella', () => {
    const data = build(
      [
        { slug: 'a', rows: [[10]], dungeons: [one(1)] },
        { slug: 'b', rows: [[11]] },
      ],
      [quest(10), quest(11, { dungeons: [1] })],
    )
    expect(beforeDungeons(data, ['a', 'b'])).toEqual([])
    // Sin el otro Dofus elegido, ninguna misión de la ruta la pide: entra.
    expect(beforeDungeons(data, ['a']).map((e) => e.dofus)).toEqual([['a']])
  })

  it('una entrada por nivel se queda cuando su misión no nombra ninguna mazmorra', () => {
    const data = build(
      [
        {
          slug: 'a',
          rows: [[10]],
          dungeons: [
            {
              options: [
                { dungeon: 4, range: 'Nivel 80 al 114' },
                { dungeon: 5, range: 'Nivel 115 al 139' },
              ],
            },
          ],
        },
      ],
      [quest(10)],
    )
    expect(beforeDungeons(data, ['a'])).toEqual([
      {
        key: '4-5',
        options: [
          { dungeon: 4, range: 'Nivel 80 al 114' },
          { dungeon: 5, range: 'Nivel 115 al 139' },
        ],
        dofus: ['a'],
        level: 80,
      },
    ])
  })

  it('una entrada por nivel sale si su misión pide una de sus opciones', () => {
    const data = build(
      [{ slug: 'a', rows: [[10]], dungeons: [{ options: [{ dungeon: 4 }, { dungeon: 5 }] }] }],
      [quest(10, { dungeons: [5] })],
    )
    expect(beforeDungeons(data, ['a'])).toEqual([])
  })

  it('la misma entrada de dos Dofus elegidos es una fila con los dos, en el orden de elección', () => {
    const data = build([
      { slug: 'a', dungeons: [one(1)] },
      { slug: 'b', dungeons: [one(1)] },
    ])
    expect(beforeDungeons(data, ['b', 'a'])).toMatchObject([{ key: '1', dofus: ['b', 'a'] }])
  })

  it('solo mira los Dofus elegidos', () => {
    const data = build([
      { slug: 'a', dungeons: [one(1)] },
      { slug: 'b', dungeons: [one(2)] },
    ])
    expect(beforeDungeons(data, ['b']).map((e) => e.key)).toEqual(['2'])
    expect(beforeDungeons(data, [])).toEqual([])
  })

  it('va por nivel ascendente, sin nivel al final y por nombre si empatan', () => {
    const data = build([
      {
        slug: 'a',
        dungeons: [one(3), one(1), { options: [{ dungeon: 4 }, { dungeon: 5 }] }, one(2)],
      },
    ])
    expect(beforeDungeons(data, ['a']).map((e) => e.key)).toEqual(['2', '1', '4-5', '3'])
  })

  it('la clave junta los IDs de sus opciones ordenados', () => {
    const data = build([{ slug: 'a', dungeons: [{ options: [{ dungeon: 5 }, { dungeon: 4 }] }] }])
    expect(beforeDungeons(data, ['a'])[0]!.key).toBe('4-5')
  })

  it('una mazmorra que la colección no tiene no rompe: sin nivel', () => {
    const data = build([{ slug: 'a', dungeons: [one(99)] }])
    expect(beforeDungeons(data, ['a'])).toMatchObject([{ key: '99', level: null }])
  })
})

describe('splitBefore', () => {
  it('separa las que faltan de las hechas, en el mismo orden', () => {
    const data = build([{ slug: 'a', dungeons: [one(2), one(1), one(3)] }])
    const all = beforeDungeons(data, ['a'])
    const { pending, done } = splitBefore(all, ['1', 'zzz'])
    expect(pending.map((e) => e.key)).toEqual(['2', '3'])
    expect(done.map((e) => e.key)).toEqual(['1'])
  })
})
