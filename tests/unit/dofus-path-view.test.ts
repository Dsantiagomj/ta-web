import { describe, expect, it } from 'vitest'

import type { ImageAsset } from '@/components/ui/types'
import { dofusGuideView, type DofusGuideData, type PartView } from '@/lib/dofus-guides/page'
import { barStops, pathStops } from '@/lib/dofus-guides/path-view'
import { needKey } from '@/lib/guides/need-notes'
import type { RichTextState } from '@/lib/guides/page'

// El camino de la guía de un Dofus (DESIGN.md, Dofus guide page): sus partes, en paradas, con cada
// misión en su lugar del juego, y las paradas de la barra.

const text = (value: string) =>
  ({
    root: {
      type: 'root',
      direction: null,
      format: '',
      indent: 0,
      version: 1,
      children: [{ type: 'paragraph', version: 1, children: [{ type: 'text', text: value }] }],
    },
  }) as unknown as RichTextState

const scene = (name: string): ImageAsset => ({ src: `/${name}.webp`, width: 1600, height: 900 })
const quest = (title: string, id: number) => ({
  position: 1,
  title,
  href: `/${title.toLowerCase()}`,
  level: id,
  questIds: [id],
})
const achievement = (name: string, ...quests: ReturnType<typeof quest>[]) => ({
  name,
  href: `/${name.toLowerCase()}`,
  disabled: false,
  quests,
})
const places = new Map([
  [1, { scene: scene('astrub') }],
  [3, { scene: scene('bonta') }],
])

describe('pathStops', () => {
  it('una parada por logro, con sus misiones en orden y el lugar de cada una', () => {
    const parts: PartView[] = [
      { kind: 'achievement', achievement: achievement('Uno', quest('A', 1), quest('B', 2)) },
      { kind: 'achievement', achievement: achievement('Dos', quest('C', 3)) },
    ]
    const stops = pathStops(parts, { places })
    expect(stops.map(({ id, name, order }) => [id, name, order])).toEqual([
      ['p1', 'Uno', { number: 1, total: 2 }],
      ['p2', 'Dos', { number: 2, total: 2 }],
    ])
    // Los ids de las misiones siguen de una parada a otra: la barra y la vuelta los usan.
    expect(stops.flatMap((stop) => stop.quests.map((one) => [one.id, one.scene?.src]))).toEqual([
      ['m1', '/astrub.webp'],
      ['m2', undefined],
      ['m3', '/bonta.webp'],
    ])
    expect(stops[0]!.levels).toBe('Niveles 1 a 2')
    expect(stops[0]!.href).toBe('/uno')
  })

  it('un metalogro nombra sus logros, y solo el primero lo dice', () => {
    const stops = pathStops([
      {
        kind: 'metalogro',
        name: 'Un comienzo',
        achievements: [achievement('Uno', quest('A', 1)), achievement('Dos', quest('B', 2))],
      },
    ])
    expect(stops.map((stop) => stop.group)).toEqual(['Un comienzo', undefined])
  })

  it('las misiones sin nombre y las notas siguen en la parada anterior', () => {
    const stops = pathStops([
      { kind: 'achievement', achievement: achievement('Uno', quest('A', 1)) },
      { kind: 'quest', quest: quest('B', 2) },
      { kind: 'quests', quests: [quest('C', 3)] },
      { kind: 'note', text: text('Consejo') },
      { kind: 'quests', title: 'Sueltas', quests: [quest('D', 4)] },
    ])
    expect(stops.map((stop) => [stop.name, stop.quests.length, stop.notes.length])).toEqual([
      ['Uno', 3, 1],
      ['Sueltas', 1, 0],
    ])
    // Los niveles son los del logro, no los de lo que Torre puso detrás.
    expect(stops[0]!.levels).toBe('Nivel 1')
  })

  it('una nota antes de todo lo demás se queda en la primera parada, no en una suya', () => {
    const [first, ...rest] = pathStops([
      { kind: 'note', text: text('Antes') },
      { kind: 'achievement', achievement: achievement('Uno', quest('A', 1)) },
    ])
    expect(rest).toEqual([])
    expect(first).toMatchObject({ id: 'p1', name: 'Uno' })
    expect(first!.lead).toHaveLength(1)
  })

  it('una sola misión, sin logro, es una parada sin nombre; el paso a paso, la última', () => {
    const [stop] = pathStops([{ kind: 'quest', quest: quest('A', 1) }])
    expect(stop).toMatchObject({ id: 'p1', quests: [{ id: 'm1' }] })
    expect(stop).not.toHaveProperty('name')
    expect(pathStops([], { body: true })).toMatchObject([{ id: 'p1', body: true, quests: [] }])
  })

  it('un logro en preparación lo dice; el que Torre anota, lleva su nota', () => {
    const [stop] = pathStops([
      {
        kind: 'achievement',
        achievement: { ...achievement('Uno'), disabled: true, note: '(el orden no importa)' },
      },
    ])
    expect(stop).toMatchObject({ preparing: true, note: '(el orden no importa)' })
  })
})

describe('barStops', () => {
  const one = achievement('Uno', quest('A', 1), quest('B', 2))

  it('con varias paradas, una por parada; con una sola, una por misión', () => {
    const two = pathStops([
      { kind: 'achievement', achievement: one },
      { kind: 'achievement', achievement: achievement('Dos', quest('C', 3)) },
    ])
    expect(barStops(two)).toEqual([
      { id: 'p1', label: 'Uno' },
      { id: 'p2', label: 'Dos' },
    ])
    expect(barStops(pathStops([{ kind: 'achievement', achievement: one }]))).toEqual([
      { id: 'm1', label: 'A' },
      { id: 'm2', label: 'B' },
    ])
  })

  it('una sola cosa que hacer no tiene paradas: el comienzo y el huevo bastan', () => {
    expect(barStops(pathStops([{ kind: 'quest', quest: quest('A', 1) }]))).toEqual([])
    expect(barStops(pathStops([], { body: true }))).toEqual([])
  })
})

describe('dofusGuideView: el camino y lo que lo rodea', () => {
  const list = (id: number, slug: string, extra: object = {}) => ({
    id,
    name: slug,
    slug,
    state: 'published' as const,
    level: 20,
    achievements: 1,
    quests: 4,
    ...extra,
  })
  const data = (extra: Partial<DofusGuideData> = {}, guide: object = {}): DofusGuideData => ({
    guide: { id: 2, name: 'Plateado', slug: 'plateado', state: 'published', level: 20, ...guide },
    achievements: new Map(),
    questGuides: new Map([
      [
        5,
        {
          id: 5,
          slug: 'mision',
          title: 'Misión',
          quest: { id: 50, dofusId: 500, name: 'Misión', levelMin: 12, startPositions: [] },
        },
      ],
    ]),
    guideByQuest: new Map(),
    givers: new Map([[7, { renderRight: null }]]),
    dungeonBosses: new Map(),
    list: [list(1, 'dofawa'), list(2, 'plateado'), list(3, 'cacao', { state: 'preparing' })],
    siteUrl: 'https://ejemplo.test',
    ...extra,
  })

  it('la fila de los Dofus publicados, con el que sigue; tras el último, el primero', () => {
    const view = dofusGuideView(data())
    expect(view.eggs.map(({ name, current, next, meta }) => [name, current, next, meta])).toEqual([
      ['dofawa', false, true, '4 misiones, nivel 20'],
      ['plateado', true, false, '4 misiones, nivel 20'],
    ])
  })

  it('qué se hace, el nivel y de qué tipo es', () => {
    const view = dofusGuideView(
      data({}, { tag: 'event', parts: [{ blockType: 'dofusQuest', guide: 5 }] }),
    )
    expect(view.work).toBe('1 misión')
    expect(view.level).toBe('Nivel 20, de evento')
    expect(view.stops).toMatchObject([{ quests: [{ title: 'Misión', href: '/mision' }] }])
    expect(view.first).toBe('/mision')
  })

  it('una misión previa dice quién la da, su zona y su nivel', () => {
    const prerequisites = {
      root: {
        type: 'root',
        children: [
          {
            type: 'paragraph',
            children: [
              {
                type: 'link',
                fields: { linkType: 'custom', url: '/mision' },
                children: [{ type: 'text', text: 'Misión' }],
              },
            ],
          },
          {
            type: 'paragraph',
            children: [
              { type: 'text', text: 'Logro: ' },
              {
                type: 'link',
                fields: { linkType: 'custom', url: '/un-logro' },
                children: [{ type: 'text', text: 'Un logro.' }],
              },
            ],
          },
        ],
      },
    }
    const view = dofusGuideView(
      data(
        {
          prerequisiteGuides: new Map([
            [
              'mision',
              {
                quest: { id: 50, dofusId: 500, levelMin: 12, zone: 'Cania', startPositions: [] },
              },
            ],
          ]),
        },
        { prerequisites },
      ),
    )
    expect(view.prerequisites).toEqual([
      { kind: 'quest', label: 'Misión', href: '/mision', meta: 'Misión de Cania, nivel 12' },
      { kind: 'achievement', label: 'Un logro', href: '/un-logro' },
    ])
  })

  it('en Recursos, Equipables y Consumibles, lo que Torre escribe con su cantidad se copia', () => {
    const note = (value: string) => ({ blockType: 'needNote' as const, text: text(value) })
    const view = dofusGuideView(
      data(
        { noteItems: new Map([[needKey('Limo d’Grobe'), { id: 9, name: 'Limo d’Grobe' }]]) },
        {
          needs: {
            groups: [
              {
                name: 'recursos',
                rows: [
                  note('1 x Limo d’Grobe.'),
                  note('4 x recursos de un Yokianzhis (según tu gusto)'),
                ],
              },
              { name: 'consumibles', rows: [note('1 x Pandasahi o 1 x Pandaporo.')] },
              { name: 'otros', rows: [note('2 x Algo.')] },
            ],
          },
        },
      ),
    )
    const rows = view.needs!.groups.map((group) => group.parts.flatMap((part) => part.rows))
    expect(rows[0]).toMatchObject([
      { kind: 'item', item: { name: 'Limo d’Grobe' }, quantity: 1 },
      { kind: 'note', quantity: 4 },
    ])
    expect(rows[1]).toEqual([
      { kind: 'item', item: { name: 'Pandasahi' }, quantity: 1 },
      { kind: 'item', item: { name: 'Pandaporo' }, quantity: 1, or: true },
    ])
    expect(rows[2]).toMatchObject([{ kind: 'note', quantity: 2 }])
  })
})
