import { describe, expect, it } from 'vitest'

import { metalogrosIndexView, type IndexData } from '@/lib/achievements/metalogros'
import type { Media } from '@/payload-types'

const media = (id: number, name: string) => ({
  id,
  alt: name,
  url: `/api/media/file/${name}.webp`,
  width: 80,
  height: 120,
})

const quest = (name: string, levelMin: number) => ({ name, levelMin })

function data(): IndexData {
  return {
    groups: [
      {
        id: 1,
        name: 'Sufokia',
        slug: 'metalogro-sufokia',
        section: 'zones',
        order: 34,
        state: 'published',
      },
      {
        id: 2,
        name: 'Astrub',
        slug: 'metalogro-astrub',
        section: 'zones',
        order: 13,
        state: 'published',
        representative: {
          relationTo: 'npcs',
          value: { name: 'Paula Sepe', renderRight: media(9, 'paula') },
        },
      },
      {
        id: 3,
        name: 'Misiones de templo',
        slug: 'metalogro-misiones-de-templo',
        section: 'stories',
        order: 2,
        state: 'preparing',
      },
      {
        id: 4,
        name: 'Misiones de Mundo',
        slug: 'metalogro-misiones-de-mundo',
        section: 'stories',
        order: 1,
        state: 'published',
      },
      {
        id: 5,
        name: 'Justicieros',
        slug: 'metalogro-justicieros',
        section: 'stories',
        order: 7,
        state: 'preparing',
      },
      {
        id: 6,
        name: 'Haluín',
        slug: 'metalogro-haluin',
        section: 'seasonal',
        order: 3,
        state: 'published',
      },
      {
        id: 7,
        name: 'Alineamiento',
        slug: 'metalogro-alineamiento',
        section: 'stories',
        order: 3,
        state: 'published',
        guides: [70, 71],
      },
    ],
    pages: [
      {
        id: 10,
        name: 'La ocasión hace al ladrón',
        slug: 'la-ocasion-hace-al-ladron',
        state: 'published',
        group: 2,
        achievement: { icon: media(20, 'logro-203') },
        quests: [
          { name: 'Esto hace aguas', quests: [quest('Esto hace aguas', 15)] },
          { name: 'Seis pies bajo tierra', quests: [quest('Seis pies bajo tierra', 20)] },
        ],
      },
      {
        id: 11,
        name: 'La gran biblioteca',
        slug: 'la-gran-biblioteca',
        state: 'preparing',
        group: 2,
        quests: [],
      },
      {
        id: 12,
        name: 'Capitán Amakna',
        slug: 'capitan-amakna',
        state: 'published',
        group: 5,
        quests: [],
      },
      {
        id: 13,
        name: 'Otro de Justicieros',
        slug: 'otro-justicieros',
        state: 'preparing',
        group: 5,
        quests: [],
      },
    ],
    guides: new Map([
      [70, { title: 'Entrenamiento con Tarche', slug: 'entrenamiento-con-tarche' }],
      [71, { title: 'Pan para los valientes', slug: 'pan-para-los-valientes' }],
    ]),
  }
}

describe('metalogrosIndexView', () => {
  const view = metalogrosIndexView(data())
  const zone = (name: string) =>
    view.sections.flatMap((section) => section.zones).find((z) => z.name === name)!

  it('tres grupos: zonas de la A a la Z, historias por su orden y los eventos de temporada', () => {
    expect(view.sections.map((section) => [section.key, section.zones.map((z) => z.name)])).toEqual(
      [
        ['zones', ['Astrub', 'Sufokia']],
        ['stories', ['Misiones de Mundo', 'Misiones de templo', 'Alineamiento', 'Justicieros']],
        ['seasonal', ['Haluín']],
      ],
    )
  })

  it('el ancla de cada zona es su slug sin «metalogro-»', () => {
    expect(zone('Astrub').anchor).toBe('astrub')
    expect(zone('Astrub').aliases).toEqual([])
  })

  it('una zona con «ñ» acepta también el ancla de Squarespace sin ella, y al revés', () => {
    const koalaks = (slug: string) => {
      const input = data()
      input.groups.push({
        id: 8,
        name: 'Montaña de los koalaks',
        slug,
        section: 'zones',
        order: 20,
        state: 'published',
      })
      return metalogrosIndexView(input)
        .sections.flatMap((section) => section.zones)
        .find((z) => z.name === 'Montaña de los koalaks')!
    }
    expect(koalaks('metalogro-montana-de-los-koalaks')).toMatchObject({
      anchor: 'montana-de-los-koalaks',
      aliases: ['montaa-de-los-koalaks'],
    })
    expect(koalaks('metalogro-montaa-de-los-koalaks')).toMatchObject({
      anchor: 'montaa-de-los-koalaks',
      aliases: ['montana-de-los-koalaks'],
    })
  })

  it('una zona sin nada publicado se ve apagada entera', () => {
    expect(zone('Misiones de templo')).toMatchObject({ off: true, preparing: true })
  })

  it('una en preparación con algún logro publicado se abre, con la etiqueta', () => {
    expect(zone('Justicieros')).toMatchObject({ off: false, preparing: true })
    expect(zone('Justicieros').achievements.map((a) => [a.name, a.href, a.off])).toEqual([
      ['Capitán Amakna', '/capitan-amakna', false],
      ['Otro de Justicieros', undefined, true],
    ])
  })

  it('los logros con su icono, «2 misiones · Nivel 15 a 20» y sin enlace los de En preparación', () => {
    const [ocasion, biblioteca] = zone('Astrub').achievements
    expect(ocasion).toMatchObject({
      href: '/la-ocasion-hace-al-ladron',
      meta: '2 misiones · Nivel 15 a 20',
    })
    expect(ocasion!.icon?.src).toBe('/api/media/file/logro-203.webp')
    expect(biblioteca).toMatchObject({ off: true })
    expect(biblioteca).not.toHaveProperty('href')
  })

  it('el arte de la ficha es el render del representante', () => {
    expect(zone('Astrub').art?.src).toBe('/api/media/file/paula.webp')
  })

  it('un recuento callado: sus logros, o sus guías si no tiene logros', () => {
    expect(zone('Astrub').count).toBe('2 logros')
    expect(zone('Alineamiento').count).toBe('2 misiones')
    expect(zone('Alineamiento').guides).toEqual([
      { name: 'Entrenamiento con Tarche', href: '/entrenamiento-con-tarche' },
      { name: 'Pan para los valientes', href: '/pan-para-los-valientes' },
    ])
  })

  it('las guías que no son de ningún logro salen en la zona donde empiezan, por nivel', () => {
    const input = data()
    const place = (id: number, title: string, quest: object) =>
      input.guides.set(id, {
        title,
        slug: `guia-${id}`,
        quest: { dofusId: id, ...quest },
      })
    input.areas = new Map([
      [300, 18],
      [301, 5],
    ])
    const at = (subAreaId: number) => ({ startPositions: [{ subAreaId }] })
    place(901, 'Alta', { levelMin: 100, repeats: 'daily', ...at(300) })
    place(902, 'Baja', { levelMin: 20, repeats: 'weekly', ...at(300) })
    // La temporada manda sobre el sitio; sin sitio, la categoría del juego; sin nada, solo el buscador.
    place(903, 'De Nawidad', { categoryId: 26, ...at(300) })
    place(904, 'De Sufokia', { categoryId: 30, levelMin: 60 })
    place(905, 'De ningún sitio', { categoryId: 4 })
    const view = metalogrosIndexView(input)
    const guides = (name: string) =>
      view.sections.flatMap(({ zones }) => zones).find((z) => z.name === name)!.guides
    expect(guides('Astrub')).toEqual([
      { name: 'Baja', href: '/guia-902', meta: 'Nivel 20 · Semanal', level: 20 },
      { name: 'Alta', href: '/guia-901', meta: 'Nivel 100 · Diaria', level: 100 },
    ])
    expect(guides('Sufokia')).toEqual([
      { name: 'De Sufokia', href: '/guia-904', meta: 'Nivel 60', level: 60 },
    ])
    expect(view.search.g).toContainEqual(['Alta', '/guia-901', 'Astrub'])
    expect(view.search.g).toContainEqual(['De ningún sitio', '/guia-905', ''])
    expect(view.search.g).toContainEqual(['De Nawidad', '/guia-903', ''])
  })

  it('la misión de clase de un logro publicado sale en su zona, una por clase', () => {
    const classes = (state: 'published' | 'preparing') => {
      const base = data()
      const job = [
        { ...quest('Tarot, cuéntamelo', 20), dofusId: 1967, startCriterion: 'Qf=2009&PG=5' },
        { ...quest('Visita de inspección', 20), dofusId: 1963, startCriterion: 'Qf=2009&PG=1' },
      ]
      base.pages[0] = { ...base.pages[0]!, state, quests: [{ quests: job }] }
      base.guides.set(80, { title: 'Tarot', slug: 'tarot-cuentamelo', quest: job[0] })
      base.guides.set(81, { title: 'Visita', slug: 'visita-de-inspeccion', quest: job[1] })
      return metalogrosIndexView(base).sections.flatMap(({ zones }) =>
        zones.map(({ name, classes }) => [name, classes?.map(({ slug, href }) => [slug, href])]),
      )
    }
    const found = classes('published').filter(([, list]) => list)
    expect(found).toEqual([
      [
        'Astrub',
        [
          ['feca', '/visita-de-inspeccion'],
          ['xelor', '/tarot-cuentamelo'],
        ],
      ],
    ])
    expect(classes('preparing').every(([, list]) => !list)).toBe(true)
  })

  it('la que ya pide un logro o puso Torre en una lista no se repite', () => {
    const input = data()
    const asked = input.pages
      .flatMap((page) => page.quests ?? [])
      .flatMap((row) => row.quests ?? [])
    const first = asked[0] as { dofusId?: number }
    first.dofusId = 77
    input.areas = new Map([[300, 18]])
    input.guides.set(901, {
      title: 'Repetida',
      slug: 'repetida',
      quest: { dofusId: 77, startPositions: [{ subAreaId: 300 }] },
    })
    const all = metalogrosIndexView(input).sections.flatMap(({ zones }) => zones)
    expect(all.flatMap(({ guides }) => guides).map(({ name }) => name)).not.toContain('Repetida')
  })

  it('los datos de la búsqueda: zonas, logros y misiones, con lo apagado marcado', () => {
    expect(view.search.z).toContainEqual(['Misiones de templo', 'misiones-de-templo', '', 1])
    expect(view.search.a).toContainEqual([
      'La gran biblioteca',
      'Astrub',
      '/la-gran-biblioteca',
      0,
      1,
    ])
    const ocasion = view.search.a.findIndex((a) => a[0] === 'La ocasión hace al ladrón')
    expect(view.search.q).toContainEqual(['Seis pies bajo tierra', 2, ocasion])
  })

  it('una misión se busca por el nombre que Torre dio a su fila y por el de cada misión de la fila', () => {
    const input = data()
    input.pages[0]!.quests = [
      { name: 'El safari de almas jaras', quests: [quest('Trofeo de caza', 15)] },
      { name: '', quests: [quest('Seis pies bajo tierra', 20)] },
      { name: '', quests: [quest('Un lirio', 30), quest('Otro lirio', 30)] },
      { name: 'Esto hace aguas', quests: [quest('Esto hace aguas', 15)] },
    ]
    const { search } = metalogrosIndexView(input)
    const ocasion = search.a.findIndex((a) => a[0] === 'La ocasión hace al ladrón')
    expect(search.q).toContainEqual(['El safari de almas jaras', 1, ocasion])
    expect(search.q).toContainEqual(['Trofeo de caza', 1, ocasion])
    expect(search.q).toContainEqual(['Seis pies bajo tierra', 2, ocasion])
    expect(search.q).toContainEqual(['Un lirio', 3, ocasion])
    expect(search.q).toContainEqual(['Otro lirio', 3, ocasion])
    // Si la misión se llama como su fila, sale una vez.
    expect(search.q.filter((row) => row[0] === 'Esto hace aguas')).toHaveLength(1)
  })

  it('las guías que no están en la fila de un logro publicado se buscan aparte', () => {
    const input = data()
    // Una guía suelta, de ningún metalogro.
    input.guides.set(80, { title: 'La leyenda del bosque', slug: 'la-leyenda-del-bosque' })
    // Con el nombre de una fila de un logro publicado: ya se encuentra por la fila.
    input.guides.set(81, { title: 'Esto hace aguas', slug: 'esto-hace-aguas' })
    // Con el nombre de una fila de un logro En preparación: la fila no se elige, la guía sí.
    input.pages[1]!.quests = [{ name: 'El libro perdido', quests: [quest('El libro perdido', 40)] }]
    input.guides.set(82, { title: 'El libro perdido', slug: 'el-libro-perdido' })
    const { search } = metalogrosIndexView(input)
    expect(search.g).toEqual([
      ['Entrenamiento con Tarche', '/entrenamiento-con-tarche', 'Alineamiento'],
      ['Pan para los valientes', '/pan-para-los-valientes', 'Alineamiento'],
      ['El libro perdido', '/el-libro-perdido', ''],
      ['La leyenda del bosque', '/la-leyenda-del-bosque', ''],
    ])
  })
})

describe('la corrección de Torre en el índice de metalogros', () => {
  const torre = media(77, 'de-torre') as unknown as Media
  const zoneOf = (input: IndexData, name: string) =>
    metalogrosIndexView(input)
      .sections.flatMap((section) => section.zones)
      .find((z) => z.name === name)!

  it('el representante con la imagen de Torre; oculto, sin arte', () => {
    const fixed = data()
    const astrub = fixed.groups.find((group) => group.name === 'Astrub')!
    astrub.representative = {
      relationTo: 'npcs',
      value: { name: 'Paula Sepe', renderRight: media(9, 'paula'), correction: { image: torre } },
    }
    expect(zoneOf(fixed, 'Astrub').art?.src).toBe('/api/media/file/de-torre.webp')
    astrub.representative = {
      relationTo: 'npcs',
      value: { name: 'Paula Sepe', renderRight: media(9, 'paula'), correction: { hidden: true } },
    }
    expect(zoneOf(fixed, 'Astrub').art).toBeUndefined()
  })

  it('el icono y el nivel de cada logro, corregidos', () => {
    const fixed = data()
    const page = fixed.pages[0]!
    page.achievement = { icon: media(5, 'logro'), correction: { image: torre } }
    page.quests = [{ quests: [{ name: 'Una', levelMin: 10, correction: { level: 12 } }] }]
    const achievement = metalogrosIndexView(fixed)
      .sections.flatMap((section) => section.zones)
      .flatMap((z) => z.achievements)
      .find((a) => a.name === page.name)!
    expect(achievement.icon?.src).toBe('/api/media/file/de-torre.webp')
    expect(achievement.meta).toContain('12')
    page.quests = [{ quests: [{ name: 'Una', correction: { name: 'Una de Torre' } }] }]
    const names = metalogrosIndexView(fixed).search.q.map(([name]) => name)
    expect(names).toContain('Una de Torre')
  })
})

describe('las misiones de cada logro, para el progreso de un personaje', () => {
  const q = (dofusId: number, extra: object = {}) => ({
    name: `Misión ${dofusId}`,
    levelMin: 10,
    dofusId,
    ...extra,
  })
  /** El logro del juego que pide solo misiones: cada una está también en sus objetivos. */
  const onlyQuests = (count: number) => ({
    quests: Array.from({ length: count }, () => ({})),
    objectives: Array.from({ length: count }, (_, index) => ({ name: `Misión ${index + 1}` })),
  })
  /** «La ocasión hace al ladrón» con los cambios de la prueba; sin decirlo, pide solo sus filas. */
  const achievementWith = (changes: Partial<IndexData['pages'][number]>) => {
    const input = data()
    const achievement = onlyQuests(changes.quests?.length ?? 0)
    Object.assign(input.pages[0]!, { achievement, ...changes })
    return metalogrosIndexView(input)
      .sections.flatMap((section) => section.zones)
      .flatMap((zone) => zone.achievements)
      .find((achievement) => achievement.name === input.pages[0]!.name)!
  }

  it('los ids de DofusDB por filas, con las alternativas juntas', () => {
    const achievement = achievementWith({
      quests: [{ quests: [q(1975)] }, { name: 'La de tu clase', quests: [q(5), q(6)] }],
    })
    expect(achievement.rows).toBe('1975 5,6')
    expect(achievement).not.toHaveProperty('more')
  })

  it('con vías, las comunes y las de cada una', () => {
    const quests = [{ quests: [q(208)] }, { quests: [q(209), q(210)] }, { quests: [q(211)] }]
    const paths = [{ name: 'Traidor' }, { name: 'No traidor' }]
    expect(achievementWith({ quests, paths }).rows).toBe('208|209 211|210 211')
    // Una vía sin nombre las anula, como en su página: la fila es de alternativas.
    expect(achievementWith({ quests, paths: [{ name: 'Traidor' }, { name: ' ' }] }).rows).toBe(
      '208 209,210 211',
    )
  })

  it('un logro que pide algo más que misiones lo dice', () => {
    const asks = (objectives: string[]) =>
      achievementWith({
        quests: [{ quests: [q(1)] }],
        achievement: {
          quests: [{}],
          objectives: objectives.map((name) => ({ name })),
        },
      })
    expect(asks(['Misión 1'])).not.toHaveProperty('more')
    expect(asks(['Misión 1', 'Fular de Explingon']).more).toBe(true)
  })

  it('sin saber todo lo que pide el logro, tampoco basta con sus misiones', () => {
    const quests = [{ quests: [q(1)] }, { quests: [q(2)] }]
    const { quests: gameQuests, objectives } = onlyQuests(2)
    const more = (achievement: IndexData['pages'][number]['achievement']) =>
      achievementWith({ quests, achievement }).more
    // Con el dato completo, sus misiones bastan.
    expect(more({ quests: gameQuests, objectives })).toBeUndefined()
    // La importación pone cada misión también en los objetivos: vacíos o de menos, faltan.
    expect(more({ quests: gameQuests, objectives: [] })).toBe(true)
    expect(more({ quests: gameQuests, objectives: null })).toBe(true)
    expect(more({ quests: gameQuests, objectives: objectives.slice(1) })).toBe(true)
    // Sin nada del juego: DofusDB no dio sus objetivos, o la página no tiene logro.
    expect(more({ quests: [], objectives: [] })).toBe(true)
    expect(more(null)).toBe(true)
    expect(more(7)).toBe(true)
  })

  it('una fila cuyas misiones pide el juego por separado las pide todas; la de clase y las vías, no', () => {
    const objectives = (count: number) => Array.from({ length: count }, () => ({ name: 'x' }))
    // «El safari de almas» de Trofeo de caza: cuatro objetivos que Torre puso en una fila.
    const hunt = [q(740), q(737), q(739), q(738)]
    const separate = hunt.map((quest) => ({ quests: [quest] }))
    const trophy = achievementWith({
      quests: [{ name: 'El safari de almas', quests: hunt }],
      achievement: { quests: separate, objectives: objectives(4) },
    })
    expect(trophy.rows).toBe('740+737+739+738')
    expect(trophy).not.toHaveProperty('more')

    // La misión de clase: un solo objetivo con todas, así que vale cualquiera.
    const job = [q(5), q(6)]
    expect(
      achievementWith({
        quests: [{ quests: job }],
        achievement: { quests: [{ quests: job }], objectives: objectives(1) },
      }).rows,
    ).toBe('5,6')
    // Las vías se reparten igual que antes.
    expect(
      achievementWith({
        quests: [{ quests: [q(209), q(210)] }],
        paths: [{ name: 'Traidor' }, { name: 'No traidor' }],
        achievement: { quests: [{ quests: [q(209), q(210)] }], objectives: objectives(1) },
      }).rows,
    ).toBe('|209|210')
  })

  it('una fila cuya misión no se puede marcar deja el logro sin saberse', () => {
    const hidden = q(2, { correction: { hidden: true } })
    expect(achievementWith({ quests: [{ quests: [q(1)] }, { quests: [hidden] }] })).toMatchObject({
      rows: '1',
      more: true,
    })
    expect(achievementWith({ quests: [{ quests: [q(1)] }, { quests: [] }] }).more).toBe(true)
  })

  it('sin misiones, o En preparación, no lleva nada', () => {
    expect(achievementWith({ quests: [] })).not.toHaveProperty('rows')
    expect(
      achievementWith({ quests: [{ quests: [q(1)] }], state: 'preparing' }),
    ).not.toHaveProperty('rows')
  })
})

describe('lo que necesita el mapa', () => {
  const placed = (name: string, levelMin: number, x: number) => ({
    ...quest(name, levelMin),
    startPositions: [{ x, y: 0 }],
  })
  const achievementsOf = (input: IndexData) =>
    metalogrosIndexView(input).sections.flatMap(({ zones }) =>
      zones.flatMap(({ achievements }) => achievements),
    )

  it('cada logro publicado dice sus niveles y por dónde pasa', () => {
    const input = data()
    input.pages[0]!.quests = [
      { quests: [placed('Esto hace aguas', 15, 0)] },
      { quests: [placed('Seis pies bajo tierra', 20, 1)] },
    ]
    const [first] = achievementsOf(input).filter(
      ({ href }) => href === '/la-ocasion-hace-al-ladron',
    )
    expect(first).toMatchObject({ levels: [15, 20], stops: '6515,4969 6584,4969' })
  })

  it('los sitios de otro mundo no salen, y sin sitios no hay campo', () => {
    const input = data()
    input.pages[0]!.quests = [
      { quests: [{ ...quest('Lejos', 15), startPositions: [{ x: 0, y: 0, subAreaId: 900 }] }] },
    ]
    input.elsewhere = new Set([900])
    const [first] = achievementsOf(input).filter(
      ({ href }) => href === '/la-ocasion-hace-al-ladron',
    )
    expect(first).not.toHaveProperty('stops')
  })

  it('un logro en preparación no dice por dónde pasa', () => {
    const input = data()
    input.pages[0]!.state = 'preparing'
    input.pages[0]!.quests = [{ quests: [placed('Esto hace aguas', 15, 0)] }]
    expect(achievementsOf(input).every((each) => !('stops' in each))).toBe(true)
  })
})
