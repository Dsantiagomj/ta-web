import { describe, expect, it } from 'vitest'

import {
  achievementPageView,
  type AchievementPageData,
  type PageCities,
} from '@/lib/achievements/page'

// Un logro de alineamiento: las misiones de cada ciudad, que Torre escribió en su texto, son sus vías.

const quest = (id: number, name: string, levelMin: number, x: number) => ({
  id,
  dofusId: id * 100,
  name,
  levelMin,
  startPositions: [{ npcId: id * 10, x, y: 1, subAreaId: 1 }],
  prerequisites: [],
})
const tarche = quest(1, 'Entrenamiento con Tarche', 31, -30)
const claudia = quest(2, 'La camarera Doña Claudia', 32, -31)
const armas = quest(3, 'El loco entrechocar de las armas', 31, -26)
const maestro = quest(4, 'Maestro espía', 32, -27)
const asesinato = quest(5, 'Asesinato efectuado', 32, -28)

const ranks: PageCities = {
  choice: false,
  paths: [
    {
      city: 'bonta',
      rows: [
        { number: 1, title: 'Entrenamiento con Tarche', quest: tarche },
        { number: 2, title: 'La camarera', quest: claudia },
        { number: 3, title: 'La forja de la felicidad', quest: null },
      ],
    },
    {
      city: 'brakmar',
      rows: [
        { number: 1, title: 'El loco entrechocar', quest: armas },
        { number: 2, title: 'Maestro espía', quest: maestro },
        { number: 2, title: 'Asesinato efectuado', quest: asesinato },
      ],
    },
  ],
}

const data = (cities: PageCities, description = 'Alcanzar el nivel 10 de un alineamiento.') =>
  ({
    page: {
      id: 1,
      name: 'En guardia',
      slug: 'en-guardia',
      state: 'published',
      points: 10,
      quests: [],
      cities,
      achievement: { description, objectives: [{ name: 'Alineamiento 10' }] },
    },
    siblings: [],
    guides: [
      { questId: 1, slug: 'entrenamiento-con-tarche', needs: { notes: '1 x Combate (solo).' } },
      {
        questId: 3,
        slug: 'el-loco-entrechocar-de-las-armas',
        needs: { notes: '2 x Combate (solo).' },
      },
    ],
    givers: new Map([
      [10, { name: 'Tarche' }],
      [30, { name: 'Oto Mustam' }],
    ]),
    noteItems: new Map(),
    dungeonBosses: new Map(),
    siteUrl: 'https://torrentearcano.com',
  }) as unknown as AchievementPageData

describe('achievementPageView de un logro de alineamiento', () => {
  const view = achievementPageView(data(ranks))
  const [bonta, brakmar] = view.paths

  it('una vía por ciudad, con el número de cada misión y sin comunes', () => {
    expect(view.quests).toEqual([])
    expect(view.paths.map(({ name, city }) => [name, city])).toEqual([
      ['Bonta', 'bonta'],
      ['Brakmar', 'brakmar'],
    ])
    expect(bonta!.quests.map((q) => [q.position, q.title, q.level])).toEqual([
      [1, 'Entrenamiento con Tarche', 31],
      [2, 'La camarera Doña Claudia', 32],
      [3, 'La forja de la felicidad', undefined],
    ])
    expect(bonta!.quests[0]).toMatchObject({
      href: '/entrenamiento-con-tarche',
      questIds: [100],
      path: 0,
    })
    expect(brakmar!.quests.map((q) => q.position)).toEqual([1, 2, 2])
  })

  it('de tres con el mismo número, la primera y uno de los finales: hecho uno, valen los demás', () => {
    const [bonta, brakmar] = ranks.paths
    const ending = { number: 2, title: 'El magnánimo', quest: quest(6, 'El magnánimo', 32, -28) }
    const two = achievementPageView(
      data({ ...ranks, paths: [bonta!, { ...brakmar!, rows: [...brakmar!.rows, ending] }] }),
    )
    expect(two.paths[1]!.quests.map(({ questIds }) => questIds)).toEqual([
      [300],
      [400],
      [500, 600],
      [600, 500],
    ])
  })

  it('cuenta los pasos de una ciudad, no los de las dos', () => {
    expect(view.meta).toEqual(['3 misiones', 'Niveles 31 a 32', '10 puntos'])
  })

  it('dice lo que pide el logro y con quién se empieza en cada ciudad', () => {
    expect(view.asks).toBe('Este logro pide alcanzar el nivel 10 de un alineamiento.')
    expect(view.objectives).toBeNull()
    expect(view.start).toBeNull()
    expect(bonta!.start).toMatchObject({ name: 'Tarche', coordinates: { x: -30, y: 1 } })
    expect(brakmar!.start).toMatchObject({ name: 'Oto Mustam' })
  })

  it('cada ciudad con lo suyo que reunir', () => {
    expect(bonta!.needs.tasks).toMatchObject([{ quantity: 1 }])
    expect(brakmar!.needs.tasks).toMatchObject([{ quantity: 2 }])
  })

  it('en las órdenes basta con una: ni se empieza por la primera ni se suma lo que piden', () => {
    const orders = achievementPageView(
      data({
        choice: true,
        paths: [
          {
            city: 'bonta',
            rows: [
              { title: 'Discípulo de Silvosse', order: 'Orden del Ojo Atento', quest: tarche },
              { title: 'Discípulo de Jiva', order: 'Orden del Espíritu', quest: claudia },
            ],
          },
          { city: 'brakmar', rows: [{ title: 'Discípulo de Djaul', quest: armas }] },
        ],
      }),
    )
    expect(orders.meta[0]).toBe('1 misión')
    expect(orders.paths[0]).toMatchObject({ choice: true })
    expect(orders.paths[0]!.start).toBeUndefined()
    expect(orders.paths[0]!.needs.tasks).toEqual([])
    expect(orders.paths[0]!.quests[0]).toMatchObject({ order: 'Orden del Ojo Atento' })
  })
})
