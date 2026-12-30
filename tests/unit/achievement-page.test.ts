import { describe, expect, it } from 'vitest'

import { achievementPageStrings } from '@/lib/achievements/strings'
import {
  achievementPageView,
  dungeonPicks,
  guideBreadcrumb,
  noteLabels,
  type AchievementPageData,
  type NoteItemDoc,
} from '@/lib/achievements/page'
import type { SearchIndex } from '@/lib/search/guide-index'
import { titleLinks } from '@/lib/site/title-links'
import { questNeeds } from '@/lib/dofusdb/quest-needs'
import { questStages } from '@/lib/dofusdb/quest-stages'
import type { RawQuest } from '@/lib/dofusdb/types'

import type { Media } from '@/payload-types'

import shownItems from '../fixtures/dofusdb/quests-shown-items.json'

// Una imagen de Media con su archivo, como la devuelve Payload con depth.
function media(id: number, name: string) {
  return { id, alt: name, url: `/api/media/file/${name}.webp`, width: 58, height: 58 }
}

const quest = (id: number, name: string, levelMin: number, extra = {}) => ({
  id,
  name,
  levelMin,
  startPositions: [{ npcId: id * 10 }],
  prerequisites: [],
  ...extra,
})

const archi = quest(1, 'Archi y sus principios', 15)
const aguas = quest(2, 'Esto hace aguas', 15, { prerequisites: [archi] })
const seis = quest(3, 'Seis pies bajo tierra', 20, { prerequisites: [aguas] })
const cazador = quest(4, 'El cazador cazado', 25)

const sibling = (id: number, name: string, slug: string, state: 'published' | 'preparing') => ({
  id,
  name,
  slug,
  state,
  achievement: { icon: media(id + 100, `logro-${id}`) },
  quests: [{ quests: [{ levelMin: 15 }] }, { quests: [{ levelMin: 30 }] }],
})

function data(overrides: Partial<AchievementPageData['page']> = {}): AchievementPageData {
  return {
    page: {
      id: 2,
      name: 'La ocasión hace al ladrón',
      slug: 'la-ocasion-hace-al-ladron',
      state: 'published',
      points: 10,
      quests: [
        { name: 'Esto hace aguas', quests: [aguas] },
        { name: 'Seis pies bajo tierra', quests: [seis] },
        { name: 'El cazador cazado', quests: [cazador] },
      ],
      rewards: {
        experience: 102_128,
        kamas: 1_105,
        items: [{ item: { id: 9, name: 'Piel pachucha', image: media(9, 'piel') }, quantity: 1 }],
      },
      achievement: {
        icon: media(1, 'logro-203'),
        countsFor: [
          { name: 'Periplo astrubiense', points: 20, achievements: 6, icon: media(2, 'logro-82') },
        ],
      },
      group: { name: 'Astrub', slug: 'metalogro-astrub' },
      ...overrides,
    },
    siblings: [
      sibling(1, 'Un ciudadano modelo', 'un-ciudadano-modelo', 'published'),
      sibling(2, 'La ocasión hace al ladrón', 'la-ocasion-hace-al-ladron', 'published'),
      sibling(3, 'La gran biblioteca', 'la-gran-biblioteca', 'preparing'),
    ],
    guides: [
      { questId: 1, slug: 'archi-y-sus-principios', needs: null },
      { questId: 2, slug: 'esto-hace-aguas', needs: { notes: '1 x Combate (solo).' } },
      {
        questId: 3,
        slug: 'seis-pies-bajo-tierra',
        needs: {
          notes: '1 x Combate (solo).\nPaciencia.',
          items: [{ item: { id: 5, name: 'Pico de tofu', image: media(5, 'pico') }, quantity: 2 }],
        },
      },
    ],
    givers: new Map([[30, { name: 'Hupe Esse', renderRight: media(30, 'hupe') }]]),
    noteItems: new Map(),
    dungeonBosses: new Map(),
    siteUrl: 'https://torrentearcano.com',
  }
}

describe('achievementPageView', () => {
  const view = achievementPageView(data())

  it('la cabecera: icono, título y «3 misiones - Niveles 15 a 25 - 10 puntos»', () => {
    expect(view.title).toBe('La ocasión hace al ladrón')
    expect(view.icon?.src).toBe('/api/media/file/logro-203.webp')
    expect(view.meta).toEqual(['3 misiones', 'Niveles 15 a 25', '10 puntos'])
  })

  it('prerrequisitos: las misiones previas de fuera del logro, enlazadas a su guía', () => {
    expect(view.facts.prerequisites).toEqual([
      { label: 'Archi y sus principios', href: '/archi-y-sus-principios', quest: true },
    ])
  })

  it('necesitarás en total: suma lo que piden las guías publicadas, con cantidad', () => {
    expect(view.needs.tasks).toMatchObject([
      { quantity: 2, label: 'Combate (solo)', kind: 'combat' },
    ])
    expect(view.needs.others).toMatchObject([{ label: 'Paciencia' }])
    expect(view.needs.items.map(({ item, quantity }) => [item.name, quantity])).toEqual([
      ['Pico de tofu', 2],
    ])
  })

  it('necesitarás en total: una nota que nombra un objeto del total se suma a ese objeto', () => {
    // Una guía enlaza el objeto y otra lo escribe como nota: sale una vez, con todo sumado,
    // venga antes la nota o el objeto, y aunque cambien las mayúsculas o las tildes.
    const dragopavo = { id: 6, name: 'Dragopavo pelirrojo', image: media(6, 'dragopavo') }
    const intestino = { id: 7, name: 'Intestino de araknáusea' }
    const view = achievementPageView({
      ...data(),
      guides: [
        {
          questId: 2,
          slug: 'esto-hace-aguas',
          needs: {
            notes: '2 x Dragopavo pelirrojo.\n1 x Combate (solo).\n3 x intestino de araknausea.',
          },
        },
        {
          questId: 3,
          slug: 'seis-pies-bajo-tierra',
          needs: {
            items: [
              { item: dragopavo, quantity: 1 },
              { item: intestino, quantity: 1 },
            ],
          },
        },
        { questId: 4, slug: 'el-cazador-cazado', needs: { notes: '1 x  Dragopavo Pelirrojo ' } },
      ],
    })
    expect(view.needs.items.map(({ item, quantity }) => [item.name, quantity])).toEqual([
      ['Dragopavo pelirrojo', 4],
      ['Intestino de araknáusea', 4],
    ])
    expect(view.needs.tasks).toMatchObject([
      { quantity: 1, label: 'Combate (solo)', kind: 'combat' },
    ])
  })

  it('necesitarás en total: las notas sin cantidad también salen, tal como las escribió Torre', () => {
    // Favores encadenados: nada de lo que Torre escribe en Necesitarás se pierde en el total.
    const view = achievementPageView({
      ...data(),
      guides: [
        {
          questId: 2,
          slug: 'esto-hace-aguas',
          needs: {
            notes:
              'Algunos combates aleatorios contra monstruos de un nivel parecido al tuyo.\n1 kama\n3 x Combates realizables en grupo.',
          },
        },
        {
          questId: 3,
          slug: 'seis-pies-bajo-tierra',
          needs: { notes: 'Hechizo Captura de almas.\n1 kama' },
        },
      ],
    })
    expect(view.needs.tasks).toMatchObject([
      {
        label: 'Algunos combates aleatorios contra monstruos de un nivel parecido al tuyo',
        kind: 'combat',
      },
      { quantity: 3, label: 'Combates realizables en grupo', kind: 'combat' },
    ])
    expect(view.needs.others).toMatchObject([{ label: 'Hechizo Captura de almas' }])
    // Los kamas de las dos guías, juntos y en su sitio.
    expect(view.needs.kamas?.quantity).toBe(2)
  })

  it('necesitarás en total: objetos, combates y mazmorras, y otros, sin perder nada', () => {
    // Favores encadenados: dos notas nombran objetos del juego tal cual; una mazmorra.
    const piedra = {
      id: 9,
      name: 'Piedra de alma mediana',
      image: media(9, 'piedra'),
    } as unknown as NoteItemDoc
    const view = achievementPageView({
      ...data(),
      guides: [
        {
          questId: 3,
          slug: 'seis-pies-bajo-tierra',
          needs: {
            notes: [
              '3 x Combates realizables en grupo.',
              '1 x Piedra de alma mediana.',
              '1 x Mazmorra Malefíscof',
              'Hechizo Captura de almas.',
              'Llave de la Fábrica de Malefíscof',
            ].join('\n'),
            items: [
              { item: { id: 5, name: 'Pico de tofu', image: media(5, 'pico') }, quantity: 2 },
            ],
          },
        },
      ],
      noteItems: new Map<string, NoteItemDoc>([
        ['Piedra de alma mediana', piedra],
        [
          'Llave de la Fábrica de Malefíscof',
          { id: 10, name: 'Llave de la Fábrica de Malefíscof' },
        ],
      ]),
    })
    expect(view.needs.items.map(({ item, quantity }) => [item.name, quantity])).toEqual([
      ['Pico de tofu', 2],
      ['Piedra de alma mediana', 1],
      ['Llave de la Fábrica de Malefíscof', undefined],
    ])
    expect(view.needs.items[1]?.item.icon?.src).toBe('/api/media/file/piedra.webp')
    expect(view.needs.tasks).toMatchObject([
      { quantity: 3, label: 'Combates realizables en grupo', kind: 'combat' },
      { quantity: 1, label: 'Mazmorra Malefíscof', kind: 'dungeon' },
    ])
    expect(view.needs.others).toMatchObject([{ label: 'Hechizo Captura de almas' }])
    // La cabecera ya no lleva Necesitarás: es su propia zona.
    expect(view.facts).not.toHaveProperty('needs')
  })

  it('necesitarás en total: cada mazmorra con su jefe; la que no se casa, con el icono genérico', () => {
    const view = achievementPageView({
      ...data(),
      guides: [
        {
          questId: 3,
          slug: 'seis-pies-bajo-tierra',
          needs: {
            // Con otra capitalización, la misma fila y el mismo jefe.
            notes: [
              '1 x Mazmorra Kumijo',
              '1 x MAZMORRA KUMIJO',
              '1 x Mazmorra de Grunob',
              'Mazmorras nivel 200',
              '1 x Combates solitarios',
            ].join('\n'),
          },
        },
      ],
      // Los jefes con imagen de las mazmorras casadas, por la clave de la nota
      // (readDungeonBosses). Grunob no está: su jefe no tiene imagen.
      dungeonBosses: new Map([['mazmorra kumijo', media(61, 'kumijo')]]),
    })
    expect(view.needs.tasks).toMatchObject([
      {
        quantity: 2,
        label: 'Mazmorra Kumijo',
        kind: 'dungeon',
        boss: expect.objectContaining({ src: '/api/media/file/kumijo.webp' }),
      },
      { quantity: 1, label: 'Mazmorra de Grunob', kind: 'dungeon' },
      { label: 'Mazmorras nivel 200', kind: 'dungeon' },
      { quantity: 1, label: 'Combates solitarios', kind: 'combat' },
    ])
  })

  describe('dungeonPicks: las mazmorras que Torre elige a mano para sus notas', () => {
    const guide = (
      notes: string,
      dungeons: { note: string; dungeon: number | { id: number } }[],
    ) => ({
      needs: { notes, dungeons },
    })

    it('por la clave de la nota, sin cantidad ni punto final ni mayúsculas', () => {
      const picks = dungeonPicks([
        guide('1 x Mazmorra Ben Ripata.', [{ note: '1 x Mazmorra Ben Ripata.', dungeon: 7 }]),
        guide('1 x Mazmorra Reina de Ladrones.', [
          { note: 'MAZMORRA reina de ladrones', dungeon: { id: 8 } },
        ]),
      ])
      expect(picks).toEqual(
        new Map([
          ['mazmorra ben ripata', 7],
          ['mazmorra reina de ladrones', 8],
        ]),
      )
    })

    it('dos guías que eligen lo mismo cuentan una vez; si eligen distinto, ninguna', () => {
      const same = guide('1 x Mazmorra Ben Ripata.', [{ note: 'Mazmorra Ben Ripata', dungeon: 7 }])
      const other = guide('Mazmorra Ben Ripata', [{ note: 'Mazmorra Ben Ripata', dungeon: 9 }])
      expect(dungeonPicks([same, same])).toEqual(new Map([['mazmorra ben ripata', 7]]))
      expect(dungeonPicks([same, other])).toEqual(new Map())
    })

    it('sin elecciones, nada', () => {
      expect(dungeonPicks([{ needs: { notes: '1 x Mazmorra Kumijo' } }, { needs: null }])).toEqual(
        new Map(),
      )
    })
  })

  describe('necesitarás en total: un objeto nombrado sin cantidad y con ella', () => {
    // Una guía nombra el objeto sin cantidad y otra pide una cantidad: la cantidad pedida
    // se queda, venga primero una u otra.
    const piedra = { id: 9, name: 'Piedra de alma mediana' } as unknown as NoteItemDoc
    const needs = (first: string, second: string) =>
      achievementPageView({
        ...data(),
        guides: [
          { questId: 2, slug: 'esto-hace-aguas', needs: { notes: first } },
          { questId: 3, slug: 'seis-pies-bajo-tierra', needs: { notes: second } },
        ],
        noteItems: new Map([['Piedra de alma mediana', piedra]]),
      }).needs.items.map(({ item, quantity }) => [item.name, quantity])

    it('primero sin cantidad, después con ella', () => {
      expect(needs('Piedra de alma mediana', '2 x Piedra de alma mediana')).toEqual([
        ['Piedra de alma mediana', 2],
      ])
    })

    it('primero con cantidad, después sin ella', () => {
      expect(needs('2 x Piedra de alma mediana', 'Piedra de alma mediana')).toEqual([
        ['Piedra de alma mediana', 2],
      ])
    })

    // Dos notas con cantidad que solo cambian en mayúsculas o tildes se suman en una fila;
    // si una escribe el nombre exacto, la fila es el objeto, sea la primera o la segunda.
    it('con cantidad y otra capitalización, en cualquier orden', () => {
      const expected = [['Piedra de alma mediana', 3]]
      expect(needs('1 x Piedra de alma mediana', '2 x piedra de alma mediana')).toEqual(expected)
      expect(needs('2 x piedra de alma mediana', '1 x Piedra de alma mediana')).toEqual(expected)
    })
  })

  describe('necesitarás en total: lo que solo hay que tener cuenta una vez', () => {
    // En el juego, varias misiones comprueban que tienes el Dofus, pero no se lo quedan: basta
    // con uno. Lo que alguna misión pide entregar (un objetivo «bring» de DofusDB) o lo que se
    // gasta (recursos, pociones) sí se suma.
    const turquesa = { id: 20, dofusId: 739, name: 'Dofus Turquesa', superTypeId: 13 }
    const vulbis = { id: 21, dofusId: 21186, name: 'Dofus vulbis', superTypeId: 13 }
    const trigo = { id: 22, dofusId: 289, name: 'Trigo', superTypeId: 9 }
    const ocre = { id: 23, dofusId: 7754, name: 'Dofus Ocre', superTypeId: 13 }
    const guide = (questId: number, needs: AchievementPageData['guides'][number]['needs']) => ({
      questId,
      slug: `guia-${questId}`,
      needs,
    })
    const totals = (
      guides: AchievementPageData['guides'],
      extra: Partial<AchievementPageData> = {},
      page: Partial<AchievementPageData['page']> = {},
    ) =>
      achievementPageView({ ...data(page), guides, ...extra }).needs.items.map(
        ({ item, quantity }) => [item.name, quantity],
      )

    it('el mismo Dofus en tres misiones: 1', () => {
      const guides = [2, 3, 4].map((id) => guide(id, { items: [{ item: turquesa, quantity: 1 }] }))
      expect(totals(guides)).toEqual([['Dofus Turquesa', 1]])
    })

    it('si una misión lo pide más veces, la que más pide', () => {
      const guides = [
        guide(2, { items: [{ item: turquesa, quantity: 1 }] }),
        guide(3, { items: [{ item: turquesa, quantity: 2 }] }),
      ]
      expect(totals(guides)).toEqual([['Dofus Turquesa', 2]])
    })

    it('un recurso que se gasta en tres misiones: la suma', () => {
      const guides = [2, 3, 4].map((id) => guide(id, { items: [{ item: trigo, quantity: 5 }] }))
      expect(totals(guides)).toEqual([['Trigo', 15]])
    })

    it('la cuerda de escalada no se gasta: una para todas las misiones', () => {
      const cuerda = { id: 24, dofusId: 9935, name: 'Cuerda de escalada', superTypeId: 9 }
      const guides = [2, 3].map((id) => guide(id, { items: [{ item: cuerda, quantity: 1 }] }))
      expect(totals(guides)).toEqual([['Cuerda de escalada', 1]])
    })

    it('un Dofus que una misión pide entregar: la suma', () => {
      // Una misión que se queda el Dofus: un objetivo «bring» con su ID de DofusDB.
      const bring = { stages: [{ objectives: [{ kind: 'bring', itemId: 21186 }] }] }
      const guides = [2, 3].map((id) => guide(id, { items: [{ item: vulbis, quantity: 1 }] }))
      const page = {
        quests: [
          { name: 'Esto hace aguas', quests: [{ ...aguas, ...bring }] },
          { name: 'Seis pies bajo tierra', quests: [seis] },
        ],
      }
      expect(totals(guides, {}, page)).toEqual([['Dofus vulbis', 2]])
    })

    it('una nota que nombra un objeto que solo hay que tener no se suma', () => {
      const guides = [2, 3, 4].map((id) => guide(id, { notes: '1 x Dofus Ocre.' }))
      const noteItems = new Map([['Dofus Ocre', ocre as unknown as NoteItemDoc]])
      expect(totals(guides, { noteItems })).toEqual([['Dofus Ocre', 1]])
    })

    it('una nota que nombra un Dofus que otra guía enlaza tampoco se suma', () => {
      const guides = [
        guide(2, { items: [{ item: turquesa, quantity: 1 }] }),
        guide(3, { notes: '1 x Dofus turquesa' }),
      ]
      expect(totals(guides)).toEqual([['Dofus Turquesa', 1]])
    })

    it('una guía que enlaza el Dofus y además lo escribe en una nota: 1', () => {
      // La última piedra: «Dofus Turquesa» enlazado y «1 x Dofus turquesa.» en las notas.
      const guides = [
        guide(2, { items: [{ item: turquesa, quantity: 1 }], notes: '1 x Dofus turquesa.' }),
        guide(3, { notes: '1 x Dofus turquesa.' }),
      ]
      expect(totals(guides)).toEqual([['Dofus Turquesa', 1]])
    })
  })

  describe('necesitarás en total: lo que solo se enseña no se suma (Negro ébano)', () => {
    // Negro ébano en dev (2026-11-15) pedía «3 × Cocobur»: La espada de la roca (2035) y El
    // forjador de leyenda (2036) dicen «Enséñale a {npc}: 1 x {item,20210}», una y dos veces.
    // El PNJ solo mira la espada; con una basta. Datos reales de DofusDB y de las guías de dev.
    const cocobur = { id: 2239, dofusId: 20210, name: 'Cocobur', superTypeId: 2 }
    const raw = (id: number) => (shownItems as RawQuest[]).find((candidate) => candidate.id === id)!
    const espada = raw(2035)
    const forjador = raw(2036)
    // Lo que la guía guarda al rellenarse desde su misión (summaryToFill): solo el Cocobur
    // está en el catálogo de esta prueba.
    const guideItems = (quest: RawQuest) =>
      questNeeds(quest).items.flatMap(({ dofusId, quantity }) =>
        dofusId === cocobur.dofusId ? [{ item: cocobur, quantity }] : [],
      )
    const page = {
      quests: [
        { name: 'La espada de la roca', quests: [{ ...aguas, stages: questStages(espada) }] },
        { name: 'El forjador de leyenda', quests: [{ ...seis, stages: questStages(forjador) }] },
      ],
    }
    const guides = [
      {
        questId: aguas.id,
        slug: 'la-espada-de-la-roca',
        needs: {
          items: guideItems(espada),
          notes:
            '36 x Polvos mágicos.\n18 x Medida de sal.\n18 x Centeno.\n' +
            '4 x Combates (realizables en grupo).\n1 x Mazmorra Skonk.\n1 x Mazmorra Fraktal.\n' +
            'Misión: las primeras impresiones son engañosas.',
        },
      },
      {
        questId: seis.id,
        slug: 'el-forjador-de-leyenda',
        needs: {
          items: guideItems(forjador),
          notes:
            '2 x Combates realizables en grupo.\n1 x Combate solitario.\n' +
            '1 x Mazmorra Cocabulia.\nMisión: El daño de Búril.',
        },
      },
    ]

    it('1 × Cocobur', () => {
      const { items } = achievementPageView({ ...data(page), guides }).needs
      expect(items.map(({ item, quantity }) => [item.name, quantity])).toEqual([['Cocobur', 1]])
    })
  })

  describe('necesitarás en total: una guía que enlaza un objeto y además lo escribe en una nota', () => {
    // La última piedra enlaza «25 × Esquíritu majestuoso» y sus notas dicen «25 x Esquíritu
    // majestuoso.»: es la misma petición, no otra. Entre guías distintas se sigue sumando.
    const esquiritu = { id: 30, dofusId: 31521, name: 'Esquíritu majestuoso', superTypeId: 6 }
    const view = (guides: AchievementPageData['guides']) =>
      achievementPageView({ ...data(), guides })
    const totals = (guides: AchievementPageData['guides']) =>
      view(guides).needs.items.map(({ item, quantity }) => [item.name, quantity])

    it('enlazado 25 y nota «25 x Esquíritu majestuoso» en la misma guía: 25', () => {
      const guides = [
        {
          questId: 2,
          slug: 'la-ultima-piedra',
          needs: {
            items: [{ item: esquiritu, quantity: 25 }],
            notes: '25 x Esquíritu majestuoso.',
          },
        },
      ]
      expect(totals(guides)).toEqual([['Esquíritu majestuoso', 25]])
    })

    it('si la nota pide otra cantidad que el enlace, la de la nota, sea mayor o menor', () => {
      const guide = (linked: number, note: number) => [
        {
          questId: 2,
          slug: 'la-ultima-piedra',
          needs: {
            items: [{ item: esquiritu, quantity: linked }],
            notes: `${note} x esquiritu majestuoso`,
          },
        },
      ]
      expect(totals(guide(20, 25))).toEqual([['Esquíritu majestuoso', 25]])
      // /una-espada-que-huele-mal: el enlace pide el doble que la nota.
      expect(totals(guide(70, 35))).toEqual([['Esquíritu majestuoso', 35]])
    })

    it('la nota gana guía a guía: otra guía que solo enlaza el objeto sigue sumando lo suyo', () => {
      const guides = [
        {
          questId: 2,
          slug: 'a',
          needs: { items: [{ item: esquiritu, quantity: 70 }], notes: '35 x Esquíritu majestuoso' },
        },
        { questId: 3, slug: 'b', needs: { items: [{ item: esquiritu, quantity: 10 }] } },
      ]
      expect(totals(guides)).toEqual([['Esquíritu majestuoso', 45]])
    })

    it('el mismo objeto que se gasta en dos guías distintas: la suma', () => {
      const guides = [
        { questId: 2, slug: 'a', needs: { items: [{ item: esquiritu, quantity: 25 }] } },
        { questId: 3, slug: 'b', needs: { notes: '25 x Esquíritu majestuoso.' } },
      ]
      expect(totals(guides)).toEqual([['Esquíritu majestuoso', 50]])
    })

    it('una nota con un paréntesis es el objeto, con su paréntesis aparte', () => {
      const guides = [
        {
          questId: 2,
          slug: 'la-ultima-piedra',
          needs: {
            items: [{ item: esquiritu, quantity: 25 }],
            notes: '25 x Esquíritu majestuoso (los vende el PNJ).',
          },
        },
      ]
      const { items, others } = view(guides).needs
      expect(items.map(({ item, quantity, detail }) => [item.name, quantity, detail])).toEqual([
        ['Esquíritu majestuoso', 25, 'los vende el PNJ'],
      ])
      expect(others).toEqual([])
    })

    it('una nota con algo más que el nombre y la cantidad, sin paréntesis, se sigue viendo', () => {
      const guides = [
        {
          questId: 2,
          slug: 'la-ultima-piedra',
          needs: {
            items: [{ item: esquiritu, quantity: 25 }],
            notes: '25 x Esquíritu majestuoso que vende el PNJ.',
          },
        },
      ]
      const { items, others } = view(guides).needs
      expect(items.map(({ item, quantity }) => [item.name, quantity])).toEqual([
        ['Esquíritu majestuoso', 25],
      ])
      expect(others).toMatchObject([
        { quantity: 25, label: 'Esquíritu majestuoso que vende el PNJ' },
      ])
    })
  })

  describe('necesitarás en total: el paréntesis de una nota y los bloques', () => {
    const doc = (id: number, name: string) => ({ id, name }) as unknown as NoteItemDoc
    const noteItems = new Map<string, NoteItemDoc>([
      ['Ginseng', doc(40, 'Ginseng')],
      ['Pepita', doc(41, 'Pepita')],
      ['Ámbar gris', doc(42, 'Ámbar gris')],
      ['Ginseng raro (de verdad)', doc(43, 'Ginseng raro (de verdad)')],
    ])
    const view = (notes: string[], extra: Partial<AchievementPageData> = {}) =>
      achievementPageView({
        ...data(),
        guides: notes.map((text, at) => ({
          questId: 2 + at,
          slug: `g${at}`,
          needs: { notes: text },
        })),
        noteItems,
        ...extra,
      }).needs
    const items = (notes: string[]) =>
      view(notes).items.map(({ item, quantity, detail }) => [item.name, quantity, detail])

    it('«12 × Ginseng (para el elixir)» es Ginseng, con el paréntesis aparte', () => {
      const needs = view(['12 × Ginseng (para el elixir)'])
      expect(
        needs.items.map(({ item, quantity, detail }) => [item.name, quantity, detail]),
      ).toEqual([['Ginseng', 12, 'para el elixir']])
      expect(needs.others).toEqual([])
    })

    it('con y sin paréntesis suma al mismo objeto, y los paréntesis distintos se juntan', () => {
      expect(
        items(['12 × Ginseng (para el elixir)', '3 x Ginseng', '2 x Ginseng (para la poción)']),
      ).toEqual([['Ginseng', 17, 'para el elixir; para la poción']])
    })

    it('un objeto cuyo nombre lleva un paréntesis casa entero, sin detalle', () => {
      expect(items(['1 x Ginseng raro (de verdad)'])).toEqual([
        ['Ginseng raro (de verdad)', 1, undefined],
      ])
    })

    it('un paréntesis que no es de un objeto deja la nota entera, como Torre la escribió', () => {
      const needs = view(['2 x Hechizo raro (de fuego)'])
      expect(needs.items).toEqual([])
      expect(needs.others).toMatchObject([{ quantity: 2, label: 'Hechizo raro (de fuego)' }])
    })

    it('noteLabels: la nota entera y su nombre sin paréntesis, este solo fuera de un bloque', () => {
      const guide = (notes: string) => ({ needs: { notes } })
      expect(noteLabels([guide('12 × Ginseng (para el elixir)')])).toEqual([
        'Ginseng (para el elixir)',
        'Ginseng',
      ])
      expect(noteLabels([guide('Ten esto:\nGinseng (aparte)\n1 x Pepita (b).')])).toEqual([
        'Ten esto:',
        'Ginseng (aparte)',
        'Pepita (b)',
        'Pepita',
      ])
    })

    it('un objeto de misión que nombra una nota se suma como objeto de misión; el enlazado, no', () => {
      const kama = { id: 50, name: 'Kama de hielo', superTypeId: 14 } as unknown as NoteItemDoc
      const carta = { id: 51, dofusId: 8000, name: 'Carta de Hupe', superTypeId: 14 }
      const needs = view(['25 x Kama de hielo.\n10 x Kama de hielo.'], {
        noteItems: new Map([['Kama de hielo', kama]]),
        guides: [
          { questId: 2, slug: 'a', needs: { notes: '25 x Kama de hielo.' } },
          { questId: 3, slug: 'b', needs: { items: [{ item: carta, quantity: 1 }] } },
        ],
      })
      expect(needs.items.map(({ item, quantity, quest }) => [item.name, quantity, quest])).toEqual([
        ['Kama de hielo', 25, true],
      ])
    })

    it('un bloque sin cantidad: sus líneas son notas en Otros y desde la primera cantidad, objetos', () => {
      const needs = view([
        'Te pedirá haber completado estas misiones:\nUn viaje inesperado\nLa prueba del fuego\n200 x Pepita.',
      ])
      expect(needs.items.map(({ item, quantity }) => [item.name, quantity])).toEqual([
        ['Pepita', 200],
      ])
      expect(needs.others).toMatchObject([
        { label: 'Te pedirá haber completado estas misiones:' },
        { label: 'Un viaje inesperado' },
        { label: 'La prueba del fuego' },
      ])
    })

    it('una receta con cantidad: sus ingredientes son notas y no suman a ningún objeto', () => {
      const needs = view(['1 x Varita ósea (o la receta):\n2 x Ámbar gris.', '5 x Ámbar gris.'])
      // Solo la nota de fuera del bloque suma: la del bloque se queda como texto.
      expect(needs.items.map(({ item, quantity }) => [item.name, quantity])).toEqual([
        ['Ámbar gris', 5],
      ])
      expect(needs.others).toMatchObject([
        { quantity: 1, label: 'Varita ósea (o la receta):' },
        { quantity: 2, label: 'Ámbar gris' },
      ])
    })

    it('un ingrediente de un bloque no suma al objeto que otra guía enlaza', () => {
      const ambar = { id: 42, dofusId: 6000, name: 'Ámbar gris', superTypeId: 9 }
      const needs = view(['1 x Varita ósea (o la receta):\n2 x Ámbar gris.'], {
        guides: [
          {
            questId: 2,
            slug: 'a',
            needs: { notes: '1 x Varita ósea (o la receta):\n2 x Ámbar gris.' },
          },
          { questId: 3, slug: 'b', needs: { items: [{ item: ambar, quantity: 3 }] } },
        ],
      })
      expect(needs.items.map(({ item, quantity }) => [item.name, quantity])).toEqual([
        ['Ámbar gris', 3],
      ])
    })
  })

  it('recompensas del logro: XP de nivel 200, kamas y la bolsa', () => {
    expect(view.facts.rewards).toMatchObject({ xp: { max: 102_128 }, kamas: 1_105 })
    expect(view.facts.rewards.items.map(({ item }) => item.name)).toEqual(['Piel pachucha'])
  })

  it('las misiones en orden; sin guía publicada, sin enlace', () => {
    expect(view.quests.map((card) => [card.position, card.level, card.title, card.href])).toEqual([
      [1, 15, 'Esto hace aguas', '/esto-hace-aguas'],
      [2, 20, 'Seis pies bajo tierra', '/seis-pies-bajo-tierra'],
      [3, 25, 'El cazador cazado', undefined],
    ])
    expect(view.quests[1]!.giver?.src).toBe('/api/media/file/hupe.webp')
  })

  it('una fila de una misión lleva el nombre que le dio Torre; sin él, el de DofusDB', () => {
    const torre = achievementPageView(
      data({
        quests: [
          { name: 'El safari de almas jaras', quests: [aguas] },
          { name: '  ', quests: [seis] },
        ],
      }),
    )
    expect(torre.quests.map((card) => card.title)).toEqual([
      'El safari de almas jaras',
      'Seis pies bajo tierra',
    ])
  })

  it('cada fila lleva sus misiones de DofusDB para marcarla como hecha; una de alternativas, todas', () => {
    const view = achievementPageView(
      data({
        quests: [
          { name: 'Uno', quests: [{ ...quest(7, 'Yopuka', 20), dofusId: 70 }] },
          {
            name: 'Misión de clase',
            quests: [
              { ...quest(8, 'Ocra', 18), dofusId: 80 },
              { ...quest(9, 'Sram', 18), dofusId: 90 },
            ],
          },
          { name: 'Sin ID', quests: [quest(10, 'Feca', 18)] },
        ],
      }),
    )
    expect(view.quests.map((card) => card.questIds)).toEqual([[70], [80, 90], undefined])
  })

  it('una fila cuyas misiones pide el juego por separado las pide todas; en un solo objetivo, no', () => {
    const hunt = [
      { ...quest(7, 'Jaras', 20), dofusId: 737 },
      { ...quest(8, 'Tofus', 20), dofusId: 738 },
    ]
    const card = (game: { quests: typeof hunt }[]) =>
      achievementPageView(
        data({
          quests: [{ name: 'El safari de almas', quests: hunt }],
          achievement: { quests: game },
        }),
      ).quests[0]
    expect(card(hunt.map((one) => ({ quests: [one] })))).toMatchObject({
      questIds: [737, 738],
      allQuests: true,
    })
    expect(card([{ quests: hunt }])).not.toHaveProperty('allQuests')
    // Si al juego le falta una, no se sabe: sigue bastando cualquiera.
    expect(card([{ quests: [hunt[0]!] }])).not.toHaveProperty('allQuests')
  })

  it('una fila con alternativas lleva su nombre, sin enlace y con el nivel más bajo', () => {
    const clase = achievementPageView(
      data({
        quests: [
          { name: 'Misión de clase', quests: [quest(7, 'Yopuka', 20), quest(8, 'Ocra', 18)] },
        ],
      }),
    )
    expect(clase.quests).toMatchObject([{ position: 1, level: 18, title: 'Misión de clase' }])
  })

  it('una fila con alternativas enlaza la guía si todas llevan a la misma', () => {
    const casca = {
      name: 'Casca a los saurios',
      quests: [quest(7, 'Turistas', 1), quest(8, 'Expertos', 1)],
    }
    const one = achievementPageView({
      ...data({ quests: [casca] }),
      guides: [{ questId: 8, slug: 'casca-a-los-saurios', needs: null }],
    })
    expect(one.quests).toMatchObject([
      { position: 1, level: 1, title: 'Casca a los saurios', href: '/casca-a-los-saurios' },
    ])
    const two = achievementPageView({
      ...data({ quests: [casca] }),
      guides: [
        { questId: 7, slug: 'casca-turistas', needs: null },
        { questId: 8, slug: 'casca-expertos', needs: null },
      ],
    })
    expect(two.quests[0]).not.toHaveProperty('href')
  })

  it('el metalogro: sus logros en orden, el actual marcado, los de En preparación apagados', () => {
    expect(view.group?.name).toBe('Astrub')
    expect(
      view.group?.items.map((item) => [item.name, item.href, item.current, item.disabled]),
    ).toEqual([
      ['Un ciudadano modelo', '/un-ciudadano-modelo', false, false],
      ['La ocasión hace al ladrón', undefined, true, false],
      ['La gran biblioteca', undefined, false, true],
    ])
    expect(view.group?.items[0]).toMatchObject({ quests: 2, levels: 'Niveles 15 a 30' })
  })

  it('el logro anterior y el siguiente; el siguiente, en preparación, va apagado', () => {
    expect(view.previous).toMatchObject({
      name: 'Un ciudadano modelo',
      href: '/un-ciudadano-modelo',
    })
    expect(view.next).toMatchObject({ name: 'La gran biblioteca', disabled: true })
    expect(view.next).not.toHaveProperty('href')
  })

  it('cuenta para: los logros del juego que lo piden', () => {
    expect(view.countsFor).toEqual([
      {
        name: 'Periplo astrubiense',
        points: 20,
        achievements: 6,
        icon: expect.objectContaining({ src: '/api/media/file/logro-82.webp' }),
      },
    ])
  })

  it('las migas: solo los padres, con la página actual en el JSON-LD', () => {
    expect(view.breadcrumb.parents).toEqual([
      { name: 'Metalogros', href: '/metalogros' },
      { name: 'Astrub', href: '/metalogros#astrub' },
    ])
    expect(view.breadcrumb.jsonLd.itemListElement.at(-1)).toEqual({
      '@type': 'ListItem',
      position: 3,
      name: 'La ocasión hace al ladrón',
      item: 'https://torrentearcano.com/la-ocasion-hace-al-ladron',
    })
  })

  it('sin metalogro, las migas solo llevan el índice y no hay columna', () => {
    const alone = achievementPageView({ ...data({ group: null }), siblings: [] })
    expect(alone.breadcrumb.parents).toHaveLength(1)
    expect(alone.group).toBeNull()
    expect(alone.previous).toBeNull()
  })
})

describe('un logro sin misiones (Alineamiento): sus objetivos de DofusDB', () => {
  const objectives = (...names: string[]) => names.map((name) => ({ name }))
  const alignment = (overrides: Partial<AchievementPageData['page']> = {}) =>
    data({
      name: 'Poner orden',
      slug: 'poner-orden',
      points: 5,
      quests: [],
      rewards: { experience: 1_000, kamas: 50, items: [] },
      achievement: {
        icon: media(1, 'logro-221'),
        description: 'Alcanzar el tercer rango de una orden.',
        objectives: objectives('Rango 3', 'Nivel 130', 'Hablar con el jefe de la ciudad'),
        countsFor: [],
      },
      group: { name: 'Alineamiento', slug: 'metalogro-alineamiento' },
      ...overrides,
    })

  it('la cabecera no dice «0 misiones»: cuenta los objetivos', () => {
    const view = achievementPageView(alignment())
    expect(view.meta).toEqual(['3 objetivos', '5 puntos'])
  })

  it('en lugar de las misiones, la descripción del juego y sus objetivos en orden', () => {
    const view = achievementPageView(alignment())
    expect(view.quests).toEqual([])
    expect(view.objectives).toEqual({
      description: 'Alcanzar el tercer rango de una orden.',
      items: ['Rango 3', 'Nivel 130', 'Hablar con el jefe de la ciudad'],
    })
  })

  it('un objetivo en blanco no cuenta; sin descripción, solo los objetivos', () => {
    const view = achievementPageView(
      alignment({
        achievement: { description: ' ', objectives: objectives('Alineamiento 10', ' ') },
      }),
    )
    expect(view.objectives).toEqual({ items: ['Alineamiento 10'] })
    expect(view.meta).toEqual(['1 objetivo', '5 puntos'])
  })

  it('con misiones, nada de objetivos: las misiones ya los dicen', () => {
    const view = achievementPageView(
      data({ achievement: { objectives: objectives('Esto hace aguas'), countsFor: [] } }),
    )
    expect(view.objectives).toBeNull()
    expect(view.meta[0]).toBe('3 misiones')
  })

  it('sin misiones ni objetivos (escrito a mano), sin lista y sin «0 misiones»', () => {
    const view = achievementPageView(alignment({ achievement: null }))
    expect(view.objectives).toBeNull()
    expect(view.meta).toEqual(['5 puntos'])
  })

  it('la descripción para buscadores no habla de «0 misiones»', () => {
    const { description } = achievementPageStrings.seo
    expect(description('Poner orden', 0)).toBe(
      'Lo que pide el logro Poner orden de Dofus y sus recompensas.',
    )
    expect(description('La ocasión hace al ladrón', 3)).toContain('Las 3 misiones')
  })

  it('el logro anterior y el siguiente cuentan sus objetivos si no tienen misiones', () => {
    const page = alignment()
    const sibling = (id: number, name: string, count: number) => ({
      id,
      name,
      slug: name.toLowerCase().replace(/ /g, '-'),
      state: 'published' as const,
      achievement: { objectives: objectives(...Array.from({ length: count }, () => 'x')) },
      quests: [],
    })
    const view = achievementPageView({
      ...page,
      siblings: [sibling(1, 'Mantener en orden', 2), { ...sibling(2, 'Poner orden', 3) }],
    })
    expect(view.previous).toMatchObject({ name: 'Mantener en orden', quests: 0, objectives: 2 })
  })
})

describe('los Prerrequisitos que escribe Torre', () => {
  it('sus filas sustituyen a las calculadas, con enlace si su guía se ve', () => {
    const view = achievementPageView(
      data({
        prerequisites: [
          { text: 'Nivel 50', guide: null },
          { text: 'Archi y sus principios', guide: { slug: 'archi-y-sus-principios' } },
          // Una guía sin publicar llega sin poblar: la fila sale sin enlace.
          { text: 'Una misión suelta', guide: 77 },
        ],
      }),
    )
    expect(view.facts.prerequisites).toEqual([
      { label: 'Nivel 50', quest: false },
      { label: 'Archi y sus principios', href: '/archi-y-sus-principios', quest: true },
      { label: 'Una misión suelta', quest: true },
    ])
  })

  it('sin filas, salen las calculadas', () => {
    expect(achievementPageView(data({ prerequisites: [] })).facts.prerequisites).toEqual([
      { label: 'Archi y sus principios', href: '/archi-y-sus-principios', quest: true },
    ])
  })

  it('una fila en blanco no cuenta', () => {
    expect(
      achievementPageView(data({ prerequisites: [{ text: '  ', guide: null }] })).facts
        .prerequisites,
    ).toEqual([{ label: 'Archi y sus principios', href: '/archi-y-sus-principios', quest: true }])
  })
})

describe('la corrección de Torre gana a DofusDB en la página de logro', () => {
  const torre = media(77, 'de-torre') as unknown as Media

  it('el icono del logro y el de sus hermanos; oculto, sin icono', () => {
    const view = achievementPageView({
      ...data({ achievement: { icon: media(1, 'logro-203'), correction: { image: torre } } }),
      siblings: [
        {
          ...sibling(1, 'Un ciudadano modelo', 'un-ciudadano-modelo', 'published'),
          achievement: { icon: media(101, 'logro-1'), correction: { hidden: true } },
        },
      ],
    })
    expect(view.icon?.src).toBe('/api/media/file/de-torre.webp')
    expect(view.group?.items[0]?.icon).toBeUndefined()
  })

  it('las misiones: nombre y nivel corregidos; el PNJ, con su imagen o sin él si lo ocultó', () => {
    const view = achievementPageView({
      ...data({
        quests: [
          { name: '', quests: [{ ...seis, correction: { name: 'Seis pies', level: 21 } }] },
          { name: 'Esto hace aguas', quests: [aguas] },
        ],
      }),
      givers: new Map([
        [30, { name: 'Hupe Esse', renderRight: media(30, 'hupe'), correction: { image: torre } }],
        [20, { name: 'Oculto', renderRight: media(20, 'oculto'), correction: { hidden: true } }],
      ]),
    })
    expect(view.quests[0]).toMatchObject({
      title: 'Seis pies',
      level: 21,
      giver: { src: '/api/media/file/de-torre.webp' },
    })
    expect(view.quests[1]?.giver).toBeUndefined()
  })

  it('necesitarás en total y recompensas: objetos corregidos; los ocultos, fuera', () => {
    const view = achievementPageView({
      ...data({
        rewards: {
          items: [
            { item: { id: 9, name: 'Piel', correction: { name: 'Piel pachucha' } }, quantity: 1 },
            { item: { id: 8, name: 'Oculto', correction: { hidden: true } }, quantity: 1 },
          ],
        },
      }),
      guides: [
        {
          questId: 3,
          slug: 'seis-pies-bajo-tierra',
          needs: {
            items: [
              { item: { id: 5, name: 'Pico', correction: { name: 'Pico de tofu' } }, quantity: 2 },
              { item: { id: 4, name: 'Oculto', correction: { hidden: true } }, quantity: 1 },
            ],
          },
        },
      ],
    })
    expect(view.facts.rewards.items).toEqual([{ item: { name: 'Piel pachucha' }, quantity: 1 }])
    expect(view.needs.items.map(({ item, quantity }) => [item.name, quantity])).toEqual([
      ['Pico de tofu', 2],
    ])
  })
})

describe('guideBreadcrumb', () => {
  const found = {
    page: { name: 'La ocasión hace al ladrón', slug: 'la-ocasion-hace-al-ladron', published: true },
    group: { name: 'Astrub', slug: 'metalogro-astrub' },
    position: 2,
    total: 3,
  }
  const guide = { title: 'Seis pies bajo tierra', slug: 'seis-pies-bajo-tierra' }

  it('los padres de la guía: el índice, el metalogro y su logro', () => {
    const crumbs = guideBreadcrumb(found, guide, 'https://torrentearcano.com')
    expect(crumbs!.parents).toEqual([
      { name: 'Metalogros', href: '/metalogros' },
      { name: 'Astrub', href: '/metalogros#astrub' },
      { name: 'La ocasión hace al ladrón', href: '/la-ocasion-hace-al-ladron' },
    ])
    expect(crumbs!.jsonLd.itemListElement.map((item) => item.item)).toEqual([
      'https://torrentearcano.com/metalogros',
      'https://torrentearcano.com/metalogros#astrub',
      'https://torrentearcano.com/la-ocasion-hace-al-ladron',
      'https://torrentearcano.com/seis-pies-bajo-tierra',
    ])
  })

  it('un logro En preparación no tiene página: las migas acaban en el metalogro', () => {
    const crumbs = guideBreadcrumb(
      { ...found, page: { ...found.page, published: false } },
      guide,
      'https://torrentearcano.com',
    )
    expect(crumbs!.parents.map((crumb) => crumb.name)).toEqual(['Metalogros', 'Astrub'])
  })

  it('sin logro, sin migas', () => {
    expect(guideBreadcrumb(null, guide, 'https://torrentearcano.com')).toBeNull()
  })
})

describe('un logro con vías (El monárquico, Agricultura o alquimia)', () => {
  const info = quest(11, 'Info para un verdadero traidor', 40)
  const emisario = quest(21, 'Emisario del rey', 40)
  const usurpacion = quest(12, 'Usuwpación de Identidad', 50)
  const principe = quest(22, 'El Pwíncipe', 50)
  const conVias = (overrides: Partial<AchievementPageData['page']> = {}) => {
    const base = data({
      paths: [{ name: 'Traidor' }, { name: 'No traidor' }],
      quests: [
        { name: 'Esto hace aguas', quests: [aguas] },
        { name: 'Seis pies bajo tierra', quests: [seis] },
        { name: 'Cuarta misión de Allister', quests: [info, emisario] },
        { name: 'Quinta misión de Allister', quests: [usurpacion, principe] },
      ],
      ...overrides,
    })
    return {
      ...base,
      guides: [
        ...base.guides,
        { questId: 11, slug: 'info-traidor', needs: { notes: '2 x Combate (solo).' } },
        {
          questId: 21,
          slug: 'emisario-del-rey',
          needs: {
            items: [
              { item: { id: 6, name: 'Tela púrpura', image: media(6, 'tela') }, quantity: 1 },
            ],
          },
        },
      ],
    }
  }
  const view = achievementPageView(conVias())

  it('las filas de antes de la primera fila con una misión por vía son comunes', () => {
    expect(view.quests.map((card) => [card.position, card.title])).toEqual([
      [1, 'Esto hace aguas'],
      [2, 'Seis pies bajo tierra'],
    ])
  })

  it('cada vía lleva su misión de cada fila, por orden: su nombre, su nivel y su guía', () => {
    expect(view.paths.map((path) => path.name)).toEqual(['Traidor', 'No traidor'])
    expect(
      view.paths.map((path) =>
        path.quests.map((card) => [card.position, card.level, card.title, card.href]),
      ),
    ).toEqual([
      [
        [3, 40, 'Info para un verdadero traidor', '/info-traidor'],
        [4, 50, 'Usuwpación de Identidad', undefined],
      ],
      [
        [3, 40, 'Emisario del rey', '/emisario-del-rey'],
        [4, 50, 'El Pwíncipe', undefined],
      ],
    ])
  })

  it('cada vía dice cuántas misiones tiene y sus niveles', () => {
    expect(view.paths.map((path) => path.meta)).toEqual([
      ['2 misiones', 'Niveles 40 a 50'],
      ['2 misiones', 'Niveles 40 a 50'],
    ])
  })

  it('la cabecera cuenta las filas y los niveles de todas las vías', () => {
    expect(view.meta).toEqual(['4 misiones', 'Niveles 15 a 50', '10 puntos'])
  })

  it('necesitarás en total de cada vía: las misiones comunes más las de esa vía', () => {
    const [traidor, leal] = view.paths
    expect(traidor!.needs.tasks).toMatchObject([
      { quantity: 4, label: 'Combate (solo)', kind: 'combat' },
    ])
    expect(traidor!.needs.items.map(({ item }) => item.name)).toEqual(['Pico de tofu'])
    expect(leal!.needs.tasks).toMatchObject([
      { quantity: 2, label: 'Combate (solo)', kind: 'combat' },
    ])
    expect(leal!.needs.items.map(({ item }) => item.name)).toEqual(['Pico de tofu', 'Tela púrpura'])
    // Lo común solo, para la página sin vías elegidas.
    expect(view.needs.tasks).toMatchObject([
      { quantity: 2, label: 'Combate (solo)', kind: 'combat' },
    ])
  })

  it('sin filas comunes (Agricultura o alquimia), todo va en las vías desde la misión 1', () => {
    const agricultura = achievementPageView(
      conVias({
        quests: [
          { name: 'Recolección en los campos de hielo', quests: [info, emisario] },
          { name: 'Recolección en el lago helado', quests: [usurpacion, principe] },
        ],
      }),
    )
    expect(agricultura.quests).toEqual([])
    expect(agricultura.paths[1]!.quests.map((card) => [card.position, card.title])).toEqual([
      [1, 'Emisario del rey'],
      [2, 'El Pwíncipe'],
    ])
  })

  it('tras la división, una fila de una misión o de otras alternativas va en todas las vías', () => {
    const mixta = achievementPageView(
      conVias({
        quests: [
          { name: 'Cuarta misión de Allister', quests: [info, emisario] },
          { name: 'Misión de clase', quests: [quest(7, 'Yopuka', 20), quest(8, 'Ocra', 18), seis] },
          { name: 'Esto hace aguas', quests: [aguas] },
        ],
      }),
    )
    for (const path of mixta.paths) {
      expect(path.quests.slice(1).map((card) => [card.position, card.title])).toEqual([
        [2, 'Misión de clase'],
        [3, 'Esto hace aguas'],
      ])
    }
  })

  it('con menos de dos vías, o sin una fila con una misión por vía, la página no se divide', () => {
    expect(achievementPageView(conVias({ paths: [{ name: 'Traidor' }] })).paths).toEqual([])
    const sinFilas = achievementPageView(
      conVias({ quests: [{ name: 'Esto hace aguas', quests: [aguas] }] }),
    )
    expect(sinFilas.paths).toEqual([])
    expect(sinFilas.quests.map((card) => card.title)).toEqual(['Esto hace aguas'])
    // Una vía sin nombre no cuenta.
    expect(
      achievementPageView(conVias({ paths: [{ name: 'Traidor' }, { name: ' ' }] })).paths,
    ).toEqual([])
  })

  it('una página sin vías no cambia', () => {
    expect(achievementPageView(data()).paths).toEqual([])
  })
})

describe('achievementPageView: una fila de Torre sin guía enlaza la página que se llama así', () => {
  const titles = titleLinks({
    guides: [
      ['El cazador cazado.', 'el-cazador-cazado', null, 25],
      ['Esto hace aguas', 'otra-aguas', null, 15],
    ],
    achievements: [['La ocasión hace al ladrón', 'la-ocasion-hace-al-ladron', 'Astrub', 10]],
  } as SearchIndex)
  const cards = (extra: Partial<AchievementPageData> = {}) =>
    achievementPageView({ ...data(), titles, ...extra }).quests

  it('una fila sin enlace cuyo nombre es el título de una página publicada la enlaza', () => {
    expect(cards()[2]).toMatchObject({ title: 'El cazador cazado', href: '/el-cazador-cazado' })
  })

  it('una fila que ya enlaza su guía conserva su enlace', () => {
    expect(cards()[0]).toMatchObject({ title: 'Esto hace aguas', href: '/esto-hace-aguas' })
  })

  it('una fila solo enlaza una guía de misión, no un logro ni otra página con su nombre', () => {
    const quests = [{ name: 'La ocasión hace al ladrón', quests: [quest(9, 'X', 1)] }]
    const page = { ...data({ quests }).page, slug: 'otro-logro' }
    const [card] = achievementPageView({ ...data({ quests }), page, titles }).quests
    expect(card!.href).toBeUndefined()
  })

  it('una fila no enlaza la propia página del logro', () => {
    const quests = [{ name: 'La ocasión hace al ladrón', quests: [quest(9, 'X', 1)] }]
    const [card] = achievementPageView({ ...data({ quests }), titles }).quests
    expect(card!.href).toBeUndefined()
  })
})

describe('achievementPageView: la ficha enlaza lo que nombra una página publicada', () => {
  const titles = titleLinks({
    guides: [
      ['Paciencia', 'paciencia', null, 10],
      ['Bienvenido a Frigost', 'bienvenido-a-frigost', null, 60],
      ['Nordalía', 'nordalia', null, 10],
      ['La ocasión hace al ladrón', 'la-ocasion-hace-al-ladron', null, 10],
    ],
  } as SearchIndex)
  const withNotes = (notes: string) => ({
    ...data(),
    titles,
    guides: [
      { questId: 3, slug: 'seis-pies-bajo-tierra', needs: { notes } },
    ] as AchievementPageData['guides'],
  })

  it('una nota de «Otros» cuyo texto entero es una página publicada la enlaza', () => {
    expect(achievementPageView({ ...data(), titles }).needs.others).toMatchObject([
      { label: 'Paciencia', href: '/paciencia' },
    ])
  })

  it('un prerrequisito de Torre sin guía enlaza la página que nombra', () => {
    const view = achievementPageView({
      ...data({
        prerequisites: [
          { text: 'Bienvenido a Frigost en curso', guide: null },
          { text: 'Nivel 50', guide: null },
        ],
      }),
      titles,
    })
    expect(view.facts.prerequisites).toEqual([
      {
        label: 'Bienvenido a Frigost en curso',
        segments: [
          { text: 'Bienvenido a Frigost', href: '/bienvenido-a-frigost' },
          { text: ' en curso' },
        ],
        quest: true,
      },
      { label: 'Nivel 50', quest: false },
    ])
  })

  it('un prerrequisito de Torre que es entero un título lo enlaza entero, con su icono', () => {
    const view = achievementPageView({
      ...data({ prerequisites: [{ text: 'Bienvenido a Frigost', guide: null }] }),
      titles,
    })
    expect(view.facts.prerequisites).toEqual([
      { label: 'Bienvenido a Frigost', href: '/bienvenido-a-frigost', quest: true },
    ])
  })

  it('un prerrequisito enlaza un título de una palabra si el resto es de marco', () => {
    const view = achievementPageView({
      ...data({
        prerequisites: [
          { text: 'Nordalía en curso', guide: null },
          { text: 'Nordalía al amanecer', guide: null },
        ],
      }),
      titles,
    })
    expect(view.facts.prerequisites).toEqual([
      {
        label: 'Nordalía en curso',
        segments: [{ text: 'Nordalía', href: '/nordalia' }, { text: ' en curso' }],
        quest: true,
      },
      { label: 'Nordalía al amanecer', quest: false },
    ])
  })

  it('un prerrequisito no enlaza la propia página', () => {
    const view = achievementPageView({
      ...data({ prerequisites: [{ text: 'Haber hecho La ocasión hace al ladrón', guide: null }] }),
      titles,
    })
    expect(view.facts.prerequisites[0]).not.toHaveProperty('segments')
  })

  it('«Otros» enlaza los títulos de varias palabras de una nota sin cantidad', () => {
    const { others } = achievementPageView(
      withNotes(
        'Hablar tras Bienvenido a Frigost.\nPaciencia absoluta.\n2 x Hablar de Bienvenido a Frigost.',
      ),
    ).needs
    expect(others[0]).toMatchObject({
      label: 'Hablar tras Bienvenido a Frigost',
      segments: [
        { text: 'Hablar tras ' },
        { text: 'Bienvenido a Frigost', href: '/bienvenido-a-frigost' },
      ],
    })
    // Una palabra suelta fuera de Prerrequisitos y una nota con cantidad no se enlazan.
    expect(others[1]).toMatchObject({ label: 'Paciencia absoluta' })
    expect(others[2]).not.toHaveProperty('segments')
  })

  it('«Otros» no enlaza la propia página', () => {
    const { others } = achievementPageView(withNotes('Repetir La ocasión hace al ladrón.')).needs
    expect(others[0]).not.toHaveProperty('segments')
  })

  it('un prerrequisito con una guía elegida sin publicar no toma otra página', () => {
    const view = achievementPageView({
      ...data({ prerequisites: [{ text: 'Bienvenido a Frigost', guide: 77 }] }),
      titles,
    })
    expect(view.facts.prerequisites).toEqual([{ label: 'Bienvenido a Frigost', quest: true }])
  })

  it('un prerrequisito con su guía enlazada no cambia', () => {
    const view = achievementPageView({
      ...data({
        prerequisites: [
          { text: 'Archi y sus principios', guide: { slug: 'archi-y-sus-principios' } },
        ],
      }),
      titles,
    })
    expect(view.facts.prerequisites).toEqual([
      { label: 'Archi y sus principios', href: '/archi-y-sus-principios', quest: true },
    ])
  })
})

describe('achievementPageView: los objetos de recompensa que son una página publicada', () => {
  const titles = titleLinks({
    guides: [],
    content: [
      ['dofus', 'Dofus Esmeralda', '/dofus-esmeralda', null],
      ['dofus', 'Piel pachucha', '/la-ocasion-hace-al-ladron', null],
    ],
  } as SearchIndex)
  const rewards = {
    items: [
      { item: { id: 9, name: 'Piel pachucha', image: media(9, 'piel') }, quantity: 1 },
      { item: { id: 10, name: 'Dofus Esmeralda' }, quantity: 1 },
    ],
  }

  it('S6: enlazan su nombre a esa página, y la propia página no se enlaza a sí misma', () => {
    const { items } = achievementPageView({ ...data({ rewards }), titles }).facts.rewards
    expect(items).toEqual([
      // Su título es el de esta misma página: sin enlace.
      { item: expect.objectContaining({ name: 'Piel pachucha' }), quantity: 1 },
      { item: { name: 'Dofus Esmeralda' }, quantity: 1, href: '/dofus-esmeralda' },
    ])
  })

  it('sin títulos publicados, los objetos salen como siempre', () => {
    const { items } = achievementPageView(data({ rewards })).facts.rewards
    expect(items.every((row) => !('href' in row))).toBe(true)
  })
})

describe('achievementPageView: dónde está cada misión y qué pide', () => {
  const at = (x: number, y: number, extra = {}) => ({ x, y, subAreaId: 95, ...extra })
  const place = (id: number, name: string, npcId: number | null, goal: object[], extra = {}) =>
    quest(id, name, 20, {
      startPositions: [at(id, 0, { npcId })],
      stages: [{ objectives: goal }],
      ...extra,
    })
  const primera = place(41, 'Una de piratas', 30, [at(9, 9)])
  const segunda = place(42, 'El tesoro', 31, [at(8, 8)])
  const base = (quests: ReturnType<typeof place>[]): AchievementPageData => ({
    ...data({ quests: quests.map((one) => ({ name: one.name, quests: [one] })) }),
    givers: new Map([
      [30, { name: 'aventurera perdida', renderRight: media(30, 'aventurera') }],
      [31, { name: 'Danathor' }],
    ]),
    subAreas: new Map([[95, { name: 'Puerto de Madrestam', worldId: 1 }]]),
    guides: [
      {
        questId: 41,
        slug: 'una-de-piratas',
        needs: {
          notes: '10 000 kamas.\n1 x Combate (solo).\n1 x Mazmorra Kardorim.',
          items: [{ item: { id: 5, name: 'Pico de tofu', image: media(5, 'pico') }, quantity: 2 }],
        },
      },
      {
        questId: 42,
        slug: 'el-tesoro',
        needs: {
          notes: '500 kamas\n2 x Combate (solo).',
          items: [{ item: { id: 5, name: 'Pico de tofu', image: media(5, 'pico') }, quantity: 3 }],
        },
      },
    ],
  })
  const view = achievementPageView(base([primera, segunda]))

  it('quién la da y dónde, con mayúscula al empezar', () => {
    expect(view.quests.map(({ index, who, coordinates }) => ({ index, who, coordinates }))).toEqual(
      [
        { index: 0, who: 'Aventurera perdida', coordinates: { x: 41, y: 0 } },
        { index: 1, who: 'Danathor', coordinates: { x: 42, y: 0 } },
      ],
    )
    expect(view.start).toEqual({
      name: 'Aventurera perdida',
      coordinates: { x: 41, y: 0 },
      sole: false,
    })
  })

  it('su mapa, con quien espera en cada sitio', () => {
    expect(view.map?.pins.map(({ name, look }) => [name, look])).toEqual([
      ['Aventurera perdida', 'npc'],
      ['Danathor', 'dot'],
    ])
  })

  it('si las da todas la misma persona, cada una dice dónde se hace y con qué jefe', () => {
    const sole = achievementPageView(base([primera, place(42, 'El tesoro', 30, [at(8, 8)])]))
    expect(sole.start).toMatchObject({ name: 'Aventurera perdida', sole: true })
    // Sin imagen del jefe, dice la subzona.
    expect(sole.quests.map(({ who, coordinates }) => [who, coordinates])).toEqual([
      ['Puerto de Madrestam', { x: 9, y: 9 }],
      ['Puerto de Madrestam', { x: 8, y: 8 }],
    ])
    const known = achievementPageView({
      ...base([primera, place(42, 'El tesoro', 30, [at(8, 8)])]),
      dungeonBosses: new Map([['mazmorra kardorim', media(77, 'kardorim')]]),
    })
    expect(known.quests.map(({ who }) => who)).toEqual(['Kardorim', 'Puerto de Madrestam'])
    expect(known.map?.pins.map(({ name, look }) => [name, look])).toEqual([
      ['Kardorim', 'boss'],
      ['El tesoro', 'dot'],
      ['Aventurera perdida', 'giver'],
    ])
  })

  it('cada objeto y cada combate dicen qué misiones los piden', () => {
    expect(view.needs.items.map(({ item, quantity, by }) => [item.name, quantity, by])).toEqual([
      [
        'Pico de tofu',
        5,
        [
          { quest: 0, quantity: 2 },
          { quest: 1, quantity: 3 },
        ],
      ],
    ])
    expect(view.needs.tasks.find(({ kind }) => kind === 'combat')).toMatchObject({
      quantity: 3,
      by: [
        { quest: 0, quantity: 1 },
        { quest: 1, quantity: 2 },
      ],
    })
  })

  it('los kamas de las notas se suman aparte y no salen en «Otros»', () => {
    expect(view.needs.kamas).toEqual({
      quantity: 10_500,
      by: [
        { quest: 0, quantity: 10_000 },
        { quest: 1, quantity: 500 },
      ],
    })
    expect(view.needs.others).toEqual([])
  })

  it('lo que pide cada misión sola; sin guía publicada, nada', () => {
    expect(view.quests[1]!.needs).toMatchObject({
      items: [{ quantity: 3 }],
      kamas: { quantity: 500 },
    })
    const alone = achievementPageView({ ...base([primera, segunda]), guides: [] })
    expect(alone.quests[0]).not.toHaveProperty('needs')
  })

  it('una entrada guardada antes de tener las subzonas sigue teniendo página', () => {
    const { subAreas: _, ...old } = base([primera])
    expect(achievementPageView(old).quests[0]).toMatchObject({ who: 'Aventurera perdida' })
  })

  it('los logros publicados de su metalogro, alrededor de este', () => {
    expect(view.chain).toEqual({
      name: 'Astrub',
      href: '/metalogros#astrub',
      items: [
        { name: 'Un ciudadano modelo', href: '/un-ciudadano-modelo' },
        { name: 'La ocasión hace al ladrón' },
      ],
      current: 1,
    })
    expect(achievementPageView({ ...data(), siblings: [] }).chain).toBeNull()
  })
})
