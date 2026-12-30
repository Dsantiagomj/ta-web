import { describe, expect, it } from 'vitest'

import {
  metalogrosIndexView,
  type IndexData,
  type IndexPageDoc,
} from '@/lib/achievements/metalogros'

// La zona Alineamiento de /metalogros: sus logros no tienen misiones enlazadas, las trae
// withCityQuests del texto de Torre, y aquí se reparten por ciudad.

const quest = (dofusId: number, name: string, levelMin: number) => ({ dofusId, name, levelMin })
const page = (id: number, name: string, cities: IndexPageDoc['cities']): IndexPageDoc => ({
  id,
  name,
  slug: name.toLowerCase().replaceAll(' ', '-'),
  state: 'published',
  group: 7,
  cities,
  quests: [],
})

const data = (): IndexData => ({
  groups: [
    {
      id: 7,
      name: 'Alineamiento',
      slug: 'metalogro-alineamiento',
      section: 'stories',
      state: 'published',
      guides: [70, 71, 72],
    },
  ],
  pages: [
    page(1, 'En guardia', {
      choice: false,
      paths: [
        {
          city: 'bonta',
          rows: [
            { number: 1, title: 'Tarche', guide: 'tarche', quest: quest(11, 'Tarche', 31) },
            { number: 2, title: 'Claudia', quest: null },
          ],
        },
        {
          city: 'brakmar',
          rows: [
            { number: 1, title: 'El loco', guide: 'el-loco', quest: quest(21, 'El loco', 31) },
            { number: 2, title: 'Espía', guide: 'espia', quest: quest(22, 'Espía', 40) },
            { number: 2, title: 'Asesino', guide: 'asesino', quest: quest(23, 'Asesino', 40) },
          ],
        },
      ],
    }),
    page(2, 'A sus ordenes', {
      choice: true,
      paths: [
        {
          city: 'bonta',
          rows: [
            { title: 'Silvosse', order: 'Ojo', guide: 'silvosse', quest: quest(31, 'S', 60) },
            { title: 'Jiva', order: 'Espíritu', guide: 'jiva', quest: quest(32, 'J', 60) },
          ],
        },
        {
          city: 'brakmar',
          rows: [{ title: 'Djaul', order: 'Corazón', guide: 'djaul', quest: quest(33, 'D', 60) }],
        },
      ],
    }),
  ],
  guides: new Map([
    [70, { title: 'Tarche', slug: 'tarche' }],
    [71, { title: 'El loco', slug: 'el-loco' }],
    [72, { title: 'Otra guía', slug: 'otra-guia' }],
  ]),
})

describe('la zona de los logros de alineamiento', () => {
  const view = () => metalogrosIndexView(data())
  const zone = () => view().sections.flatMap(({ zones }) => zones)[0]!

  it('cada logro lleva las misiones de cada ciudad, con su número, su guía y su marca', () => {
    expect(zone().cities).toBe(true)
    expect(zone().achievements[0]).toMatchObject({
      name: 'En guardia',
      href: '/en-guardia',
      levels: [31, 40],
      cities: [
        {
          city: 'bonta',
          meta: 'Misiones 1 a 2',
          quests: [
            { number: 1, title: 'Tarche', href: '/tarche', mark: '11' },
            { number: 2, title: 'Claudia' },
          ],
        },
        {
          city: 'brakmar',
          meta: 'Misiones 1 a 2',
          quests: [
            { number: 1, title: 'El loco', href: '/el-loco', mark: '21' },
            { number: 2, title: 'Espía', href: '/espia', mark: '22' },
            { number: 2, title: 'Asesino', href: '/asesino', mark: '23' },
          ],
        },
      ],
    })
    expect(zone().achievements[1]!.cities![0]).toEqual({
      city: 'bonta',
      meta: 'Nivel 60',
      quests: [
        { title: 'Silvosse', order: 'Ojo', href: '/silvosse', mark: '31' },
        { title: 'Jiva', order: 'Espíritu', href: '/jiva', mark: '32' },
      ],
    })
    expect(zone().achievements.map(({ order }) => order)).toEqual([undefined, true])
  })

  it('está completo con las de una ciudad; el de las órdenes, con una sola misión', () => {
    // Bonta tiene una sin misión conocida: esa vía no puede completarlo.
    expect(zone().achievements.map(({ rows, more }) => [rows, more])).toEqual([
      ['|21 22 23', undefined],
      ['|31|32|33', undefined],
    ])
  })

  it('de tres con el mismo número, la primera y uno de los finales', () => {
    const own = data()
    const { rows } = own.pages[0]!.cities!.paths[1]!
    rows.push({ number: 2, title: 'Trato', guide: 'trato', quest: quest(24, 'Trato', 40) })
    const [guard] = metalogrosIndexView(own).sections.flatMap(({ zones }) => zones)[0]!.achievements
    expect(guard!.cities![1]!.quests.map(({ mark }) => mark)).toEqual([
      '21',
      '22',
      '23 24',
      '24 23',
    ])
    expect(guard!.rows).toBe('|21 22 23,24')
  })

  it('sus guías no se repiten en «Otras guías», y se buscan por su logro', () => {
    expect(zone().guides).toEqual([{ name: 'Otra guía', href: '/otra-guia' }])
    const { search } = view()
    expect(search.q).toContainEqual(['El loco', 1, 0])
    expect(search.q).toContainEqual(['Asesino', 2, 0])
    expect(search.g).toEqual([['Otra guía', '/otra-guia', 'Alineamiento']])
  })
})
