import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import {
  findGuideAchievement,
  readAchievementPage,
  readMetalogrosIndex,
  readNoteItems,
} from '@/lib/achievements/queries'
import { pagesShowingGuide } from '@/collections/revalidate-dependents'
import { metalogrosIndexView } from '@/lib/achievements/metalogros'
import { achievementPageView } from '@/lib/achievements/page'
import { readSearchIndex } from '@/lib/search/read-index'
import { readSitemapData } from '@/lib/seo/read-sitemap'
import type { User } from '@/payload-types'

import { createPanelUser, startPayload, tinyPng } from './payload'

// Lo que lee la página de un logro, como un visitante (overrideAccess: false): solo lo
// publicado, y un logro En preparación no tiene página. Con la vista previa del panel, sí.

let payload: Payload
let editor: User

async function cleanUp() {
  for (const collection of [
    'achievement-pages',
    'achievement-groups',
    'achievements',
    'achievement-categories',
    'quest-guides',
    'dungeons',
  ] as const) {
    await payload.delete({ collection, where: { id: { exists: true } } })
  }
  await payload.delete({ collection: 'quests', where: { dofusId: { in: [1975, 1976, 1977] } } })
  await payload.delete({ collection: 'npcs', where: { dofusId: { equals: 4412 } } })
  await payload.delete({
    collection: 'subareas',
    where: { dofusId: { in: [990_095, 990_096, 990_097, 990_195] } },
  })
  await payload.delete({
    collection: 'items',
    where: { dofusId: { in: [990_366, 990_367, 990_368, 990_369] } },
  })
  await payload.delete({ collection: 'monsters', where: { dofusId: { equals: 990_394 } } })
  await payload.delete({ collection: 'media', where: { alt: { equals: 'Kumijo (prueba)' } } })
}

beforeAll(async () => {
  payload = await startPayload()
  await cleanUp()
  editor = await createPanelUser(payload)
  await payload.create({ collection: 'npcs', data: { dofusId: 4412, name: 'Hupe Esse' } })
  // Una mazmorra con su jefe y la imagen del jefe, que nombra una nota.
  const kumijoImage = await payload.create({
    collection: 'media',
    data: { alt: 'Kumijo (prueba)' },
    file: tinyPng(),
  })
  const kumijo = await payload.create({
    collection: 'monsters',
    data: { dofusId: 990_394, name: 'Kumijo', image: kumijoImage.id },
  })
  await payload.create({
    collection: 'dungeons',
    data: { dofusId: 990_131, name: 'Casa de los Espíritus', bosses: [kumijo.id] },
  })
  await payload.create({
    collection: 'subareas',
    data: {
      dofusId: 990_095,
      name: 'Puerto (prueba)',
      worldId: 1,
      background: kumijoImage.id,
    },
  })
  const pico = await payload.create({
    collection: 'items',
    data: { dofusId: 990_366, name: 'Pico de tofu' },
  })
  // Objetos que una nota de Necesitarás nombra sin enlazarlos; el segundo, con otra
  // capitalización: Torre no siempre copia las mayúsculas del juego.
  await payload.create({
    collection: 'items',
    data: { dofusId: 990_367, name: 'Piedra de alma mediana' },
  })
  await payload.create({
    collection: 'items',
    data: { dofusId: 990_368, name: 'Llave De La Fábrica' },
  })
  // Con «s»: la búsqueda colapsa espacios, no letras.
  await payload.create({ collection: 'items', data: { dofusId: 990_369, name: 'Dofus Esmeralda' } })
  const [aguas, seis, cazador] = [
    await payload.create({
      collection: 'quests',
      data: { dofusId: 1975, name: 'Esto hace aguas', levelMin: 15 },
    }),
    await payload.create({
      collection: 'quests',
      data: {
        dofusId: 1976,
        name: 'Seis pies bajo tierra',
        levelMin: 20,
        startPositions: [{ npcId: 4412, x: 4, y: -19, subAreaId: 990_095 }],
      },
    }),
    await payload.create({
      collection: 'quests',
      data: { dofusId: 1977, name: 'El cazador cazado', levelMin: 25 },
    }),
  ]
  await payload.create({
    collection: 'quest-guides',
    data: {
      title: 'Seis pies bajo tierra',
      slug: 'seis-pies-bajo-tierra',
      quest: seis.id,
      summary: {
        needs: {
          notes:
            '1 x Combate (solo).\n1 x Piedra de alma mediana.\nLlave de la fábrica\n1 x Mazmorra Kumijo',
          items: [{ item: pico.id, quantity: 2 }],
        },
      },
      _status: 'published',
    },
  })
  // La guía de la tercera misión, sin publicar: su tarjeta va sin enlace.
  await payload.create({
    collection: 'quest-guides',
    data: { title: 'El cazador cazado', slug: 'el-cazador-cazado', quest: cazador.id },
    draft: true,
  })
  const group = await payload.create({
    collection: 'achievement-groups',
    data: { name: 'Astrub', slug: 'metalogro-astrub', state: 'published', _status: 'published' },
  })
  for (const [dofusId, name, slug, state, quests] of [
    [1678, 'Un ciudadano modelo', 'un-ciudadano-modelo', 'published', [aguas]],
    [
      1671,
      'La ocasión hace al ladrón',
      'la-ocasion-hace-al-ladron',
      'published',
      [aguas, seis, cazador],
    ],
    [1672, 'La gran biblioteca', 'la-gran-biblioteca', 'preparing', [cazador]],
  ] as const) {
    const achievement = await payload.create({
      collection: 'achievements',
      data: { dofusId, name },
    })
    await payload.create({
      collection: 'achievement-pages',
      data: {
        achievement: achievement.id,
        name,
        slug,
        state,
        group: group.id,
        order: dofusId === 1678 ? 1 : dofusId === 1671 ? 2 : 3,
        quests: quests.map((quest) => ({ name: quest.name, quests: [quest.id] })),
        _status: 'published',
      },
    })
  }
})

afterAll(async () => {
  await cleanUp()
  await payload.destroy()
})

describe('readAchievementPage', () => {
  it('lee la página publicada con su metalogro, sus guías publicadas y quien da cada misión', async () => {
    const data = await readAchievementPage(payload, 'la-ocasion-hace-al-ladron')
    expect(data?.page).toMatchObject({
      name: 'La ocasión hace al ladrón',
      group: { name: 'Astrub' },
    })
    expect(data?.siblings.map((doc) => [doc.name, doc.state])).toEqual([
      ['Un ciudadano modelo', 'published'],
      ['La ocasión hace al ladrón', 'published'],
      ['La gran biblioteca', 'preparing'],
    ])
    // Solo lo que enseña la cadena: sin las misiones de cada hermano.
    expect(data?.siblings[0]).not.toHaveProperty('quests')
    // Solo la guía publicada; el borrador no se ve.
    expect(data?.guides.map((guide) => guide.slug)).toEqual(['seis-pies-bajo-tierra'])
    expect(data?.guides[0]?.needs?.notes).toBe(
      '1 x Combate (solo).\n1 x Piedra de alma mediana.\nLlave de la fábrica\n1 x Mazmorra Kumijo',
    )
    // Los objetos que pide, con su nombre: la página los suma en «Necesitarás en total».
    expect(data?.guides[0]?.needs?.items).toMatchObject([
      { item: { name: 'Pico de tofu' }, quantity: 2 },
    ])
    expect([...(data?.givers.values() ?? [])].map((npc) => npc.name)).toEqual(['Hupe Esse'])
  })

  it('trae los objetos que nombran las notas de Necesitarás, aunque cambien mayúsculas o tildes', async () => {
    const data = await readAchievementPage(payload, 'la-ocasion-hace-al-ladron')
    // «Llave de la fábrica» en la nota, «Llave De La Fábrica» en el juego: el mismo objeto.
    expect([...(data?.noteItems.keys() ?? [])].sort()).toEqual([
      'llave de la fabrica',
      'piedra de alma mediana',
    ])
    expect(data?.noteItems.get('llave de la fabrica')).toMatchObject({
      name: 'Llave De La Fábrica',
    })
    expect(data?.noteItems.get('piedra de alma mediana')).toMatchObject({
      name: 'Piedra de alma mediana',
    })
  })

  it('readNoteItems no mira mayúsculas, tildes ni espacios de más; sí el resto del nombre', async () => {
    const found = await readNoteItems(payload, [
      'piedra  de ALMA mediána',
      'llave de la fabrica',
      'Piedra de alma',
      'dofus   ESMERALDA',
    ])
    expect([...found.values()].map((doc) => doc.name).sort()).toEqual([
      'Dofus Esmeralda',
      'Llave De La Fábrica',
      'Piedra de alma mediana',
    ])
  })

  it('trae la imagen del jefe de cada mazmorra que nombra una nota, por la clave de la nota', async () => {
    const data = await readAchievementPage(payload, 'la-ocasion-hace-al-ladron')
    expect([...(data?.dungeonBosses.keys() ?? [])]).toEqual(['mazmorra kumijo'])
    expect(data?.dungeonBosses.get('mazmorra kumijo')).toMatchObject({ alt: 'Kumijo (prueba)' })
  })

  it('trae las subzonas de sus misiones, con su mundo y su paisaje', async () => {
    const data = await readAchievementPage(payload, 'la-ocasion-hace-al-ladron')
    expect([...(data?.subAreas ?? [])]).toEqual([
      [
        990_095,
        { name: 'Puerto (prueba)', worldId: 1, background: expect.objectContaining({ width: 1 }) },
      ],
    ])
  })

  it('trae el logro publicado que sigue en su metalogro; tras el último, ninguno', async () => {
    const first = await readAchievementPage(payload, 'un-ciudadano-modelo')
    expect(first?.following).toMatchObject({ slug: 'la-ocasion-hace-al-ladron' })
    const last = await readAchievementPage(payload, 'la-ocasion-hace-al-ladron')
    expect(last?.following).toBeNull()
  })

  it('un logro En preparación no tiene página para un visitante', async () => {
    expect(await readAchievementPage(payload, 'la-gran-biblioteca')).toBeNull()
  })

  it('la vista previa del panel lo enseña', async () => {
    const data = await readAchievementPage(payload, 'la-gran-biblioteca', {
      preview: { user: editor },
    })
    expect(data?.page.name).toBe('La gran biblioteca')
  })

  it('un slug que no es de logro, o reservado, no consulta nada', async () => {
    expect(await readAchievementPage(payload, 'no-existe')).toBeNull()
    expect(await readAchievementPage(payload, 'sistema')).toBeNull()
  })
})

describe('findGuideAchievement', () => {
  async function questId(dofusId: number) {
    const { docs } = await payload.find({
      collection: 'quests',
      where: { dofusId: { equals: dofusId } },
    })
    return docs[0]!.id
  }

  it('la página de logro de una misión, su metalogro y su lugar en ella', async () => {
    // Seis pies bajo tierra está en un solo logro: La ocasión hace al ladrón, la 2 de 3.
    expect(await findGuideAchievement(payload, await questId(1976))).toEqual({
      page: {
        name: 'La ocasión hace al ladrón',
        slug: 'la-ocasion-hace-al-ladron',
        published: true,
      },
      group: { name: 'Astrub', slug: 'metalogro-astrub' },
      position: 2,
      total: 3,
      // La cadena del final: sin guía publicada, las demás van sin enlace.
      chain: {
        quests: [
          { title: 'Esto hace aguas' },
          { title: 'Seis pies bajo tierra' },
          { title: 'El cazador cazado' },
        ],
        current: 1,
        page: {
          name: 'La ocasión hace al ladrón',
          slug: 'la-ocasion-hace-al-ladron',
          published: true,
        },
      },
      next: null,
    })
  })

  it('la cadena enlaza las guías publicadas de las otras misiones', async () => {
    const found = await findGuideAchievement(payload, await questId(1977))
    expect(found?.chain?.quests).toEqual([
      { title: 'Esto hace aguas' },
      { title: 'Seis pies bajo tierra', href: '/seis-pies-bajo-tierra' },
      { title: 'El cazador cazado' },
    ])
  })

  it('con la última misión del logro, el siguiente publicado de su metalogro', async () => {
    // Esto hace aguas es la única de Un ciudadano modelo, el primero de Astrub.
    const found = await findGuideAchievement(payload, await questId(1975))
    expect(found?.page.slug).toBe('un-ciudadano-modelo')
    expect(found?.next).toEqual({
      name: 'La ocasión hace al ladrón',
      slug: 'la-ocasion-hace-al-ladron',
      levels: 'Niveles 15 a 25',
      scene: null,
    })
    // Su cadena es la del logro del que sale su misión siguiente, aunque las migas lleven al primero.
    const own = await findGuideAchievement(payload, await questId(1975), { dofusId: 1671 })
    expect(own?.page.slug).toBe('un-ciudadano-modelo')
    expect(own?.chain).toMatchObject({ current: 0, page: { slug: 'la-ocasion-hace-al-ladron' } })
    expect(own?.chain?.quests).toHaveLength(3)
    expect(own?.next).toBeNull()
    // Tras La ocasión solo queda uno En preparación.
    expect((await findGuideAchievement(payload, await questId(1977)))?.next).toBeNull()
  })

  it('si está en varios, el primero del metalogro; uno En preparación se dice', async () => {
    // El cazador cazado está en La ocasión (publicada) y en La gran biblioteca (en preparación).
    const found = await findGuideAchievement(payload, await questId(1977))
    expect(found?.page.slug).toBe('la-ocasion-hace-al-ladron')
    expect(found?.position).toBe(3)
  })

  it('sin página de logro, nada', async () => {
    expect(await findGuideAchievement(payload, 999_999)).toBeNull()
    expect(await findGuideAchievement(payload, null)).toBeNull()
  })
})

describe('readMetalogrosIndex', () => {
  it('los metalogros, sus páginas de logro con sus misiones y las guías sueltas publicadas', async () => {
    const guides = await payload.find({
      collection: 'quest-guides',
      draft: true,
      pagination: false,
    })
    const group = (await payload.find({ collection: 'achievement-groups', limit: 1 })).docs[0]!
    await payload.update({
      collection: 'achievement-groups',
      id: group.id,
      data: { guides: guides.docs.map((guide) => guide.id) },
    })
    const index = await readMetalogrosIndex(payload)
    expect(index.groups.map((doc) => doc.name)).toEqual(['Astrub'])
    expect(index.pages.map((page) => [page.name, page.state])).toEqual([
      ['Un ciudadano modelo', 'published'],
      ['La ocasión hace al ladrón', 'published'],
      ['La gran biblioteca', 'preparing'],
    ])
    // Con el nombre y el nivel de sus misiones, para la búsqueda y «Niv. 15–25», y su id de
    // DofusDB, que es su clave en el progreso.
    expect(index.pages[1]!.quests![1]!.quests![0]).toMatchObject({
      dofusId: 1976,
      name: 'Seis pies bajo tierra',
      levelMin: 20,
      // Y dónde se juega, para el mapa: solo el sitio.
      startPositions: [{ x: 4, y: -19, subAreaId: 990_095 }],
    })
    expect(index.pages[1]!.quests![1]!.quests![0]).not.toHaveProperty('startPositions.0.npcId')
    // Solo la guía publicada: el borrador no llega a un visitante.
    expect([...index.guides.values()].map((guide) => guide.slug)).toEqual(['seis-pies-bajo-tierra'])
  })

  it('las subzonas que están en otro mundo, para no ponerlas en el de los Doce', async () => {
    const subAreas = await Promise.all(
      [
        { dofusId: 990_195, name: 'Ciudad de Astrub', worldId: 1 },
        { dofusId: 990_096, name: 'Ruinas olvidadas', worldId: 2 },
        // Toda interior: su posición es la de la puerta.
        { dofusId: 990_097, name: 'Mina de Astrub' },
      ].map((data) => payload.create({ collection: 'subareas', data })),
    )
    try {
      expect([...(await readMetalogrosIndex(payload)).elsewhere!]).toEqual([990_096])
    } finally {
      const ids = subAreas.map(({ id }) => id)
      await payload.delete({ collection: 'subareas', where: { id: { in: ids } } })
    }
  })

  it('también las guías publicadas que no están en «Otras guías»: las busca el índice', async () => {
    const group = (await payload.find({ collection: 'achievement-groups', limit: 1 })).docs[0]!
    const before = group.guides
    await payload.update({ collection: 'achievement-groups', id: group.id, data: { guides: [] } })
    try {
      const index = await readMetalogrosIndex(payload)
      expect([...index.guides.values()]).toMatchObject([
        {
          title: 'Seis pies bajo tierra',
          slug: 'seis-pies-bajo-tierra',
          // Lo que hace falta para ponerla en su zona, si no es de ningún logro.
          quest: { levelMin: 20, repeats: null, startPositions: [{ subAreaId: 990095 }] },
        },
      ])
    } finally {
      await payload.update({
        collection: 'achievement-groups',
        id: group.id,
        data: {
          guides: (before ?? []).map((guide) => (typeof guide === 'number' ? guide : guide.id)),
        },
      })
    }
  })
})

// Un metalogro con guías sueltas (Misiones de templo tiene cientos): leer sus páginas o el
// índice no debe traer cada guía entera, con sus bloques y sus imágenes. En producción eso
// eran 341 guías y 5.678 imágenes en cada lectura del índice.
describe('el metalogro de una lectura trae solo lo que se pinta', () => {
  beforeAll(async () => {
    const guides = await payload.find({
      collection: 'quest-guides',
      draft: true,
      pagination: false,
    })
    const group = (await payload.find({ collection: 'achievement-groups', limit: 1 })).docs[0]!
    await payload.update({
      collection: 'achievement-groups',
      id: group.id,
      data: { guides: guides.docs.map((guide) => guide.id) },
    })
  })

  const heavy = (guide: unknown) =>
    typeof guide === 'object' && guide !== null && ('summary' in guide || 'blocks' in guide)
  const withGuides = (group: unknown) =>
    typeof group === 'object' && group !== null && 'guides' in group

  it('el índice de metalogros no trae las guías sueltas enteras', async () => {
    const index = await readMetalogrosIndex(payload)
    expect(index.groups[0]!.guides?.some(heavy)).toBe(false)
    expect([...index.guides.values()].map((guide) => guide.slug)).toEqual(['seis-pies-bajo-tierra'])
    // Las páginas de logro del índice tampoco traen su metalogro con sus guías.
    expect(index.pages.some((page) => withGuides(page.group))).toBe(false)
  })

  it('de cada logro del índice, solo lo que se pinta: ni su texto ni sus recompensas', async () => {
    const { pages } = await readMetalogrosIndex(payload)
    const fields = new Set(pages.flatMap((page) => Object.keys(page)))
    const painted = ['achievement', 'group', 'id', 'name', 'paths', 'quests', 'slug', 'state']
    expect([...fields].sort()).toEqual(painted)
  })

  it('una página de logro trae su metalogro y sus hermanas sin las guías del metalogro', async () => {
    const data = await readAchievementPage(payload, 'la-ocasion-hace-al-ladron')
    expect(data?.page.group).toMatchObject({ name: 'Astrub', slug: 'metalogro-astrub' })
    expect(withGuides(data?.page.group)).toBe(false)
    expect(data?.siblings.some((doc) => withGuides((doc as { group?: unknown }).group))).toBe(false)
  })
})

describe('readSearchIndex', () => {
  it('lleva los logros publicados con su metalogro y los metalogros que se abren', async () => {
    const index = await readSearchIndex(payload)
    expect(index.achievements).toEqual([
      ['Un ciudadano modelo', 'un-ciudadano-modelo', 'Astrub', 1],
      ['La ocasión hace al ladrón', 'la-ocasion-hace-al-ladron', 'Astrub', 3],
    ])
    expect(index.metalogros).toEqual([['Astrub', 'astrub', expect.stringMatching(/^3 logros/)]])
    // Las guías siguen ahí, como siempre.
    expect(index.guides.map((row) => row[1])).toContain('seis-pies-bajo-tierra')
  })
})

// Torre puede escribir a mano una página de logro que DofusDB no tiene (el metalogro de
// Krosmoz, «El guardián del puente de la muerte»): sin logro enlazado, con su nombre.
describe('una página de logro sin logro de DofusDB', () => {
  const SLUG = 'el-guardian-del-puente-de-la-muerte'

  beforeAll(async () => {
    const [group] = (
      await payload.find({
        collection: 'achievement-groups',
        where: { slug: { equals: 'metalogro-astrub' } },
        depth: 0,
      })
    ).docs
    const [quest] = (
      await payload.find({ collection: 'quests', where: { dofusId: { equals: 1977 } }, depth: 0 })
    ).docs
    // Hecha en el panel por un editor, sin slug: sale del nombre.
    await payload.create({
      collection: 'achievement-pages',
      data: {
        name: 'El guardián del puente de la muerte',
        state: 'published',
        group: group!.id,
        order: 4,
        quests: [{ name: 'El cazador cazado', quests: [quest!.id] }],
        _status: 'published',
      } as never,
      overrideAccess: false,
      user: editor,
    })
  })

  it('se guarda con su nombre y el slug sale de él; sin nombre, no', async () => {
    const { docs } = await payload.find({
      collection: 'achievement-pages',
      where: { slug: { equals: SLUG } },
      depth: 0,
    })
    expect(docs[0]).toMatchObject({ name: 'El guardián del puente de la muerte' })
    expect(docs[0]?.achievement ?? null).toBeNull()
    await expect(
      payload.create({
        collection: 'achievement-pages',
        data: { state: 'published', _status: 'published' } as never,
        overrideAccess: false,
        user: editor,
      }),
    ).rejects.toMatchObject({
      data: { errors: [expect.objectContaining({ path: 'name' })] },
    })
  })

  it('caben varias sin logro', async () => {
    const other = await payload.create({
      collection: 'achievement-pages',
      data: { name: 'Logro: misiones extra de Vulkania', state: 'preparing' } as never,
      overrideAccess: false,
      user: editor,
    })
    expect(other.achievement ?? null).toBeNull()
    await payload.delete({ collection: 'achievement-pages', id: other.id })
  })

  it('tiene página, con su nombre de título y sin «Cuenta para»', async () => {
    const data = await readAchievementPage(payload, SLUG)
    expect(data).not.toBeNull()
    const view = achievementPageView({ ...data!, siteUrl: 'https://torrentearcano.com' })
    expect(view.title).toBe('El guardián del puente de la muerte')
    expect(view.countsFor).toEqual([])
    expect(view.quests.map((card) => card.title)).toEqual(['El cazador cazado'])
    expect(view.chain?.items.map((item) => item.name)).toContain(
      'El guardián del puente de la muerte',
    )
  })

  it('sale en el índice de metalogros, en la búsqueda y en el sitemap', async () => {
    const index = metalogrosIndexView(await readMetalogrosIndex(payload))
    const names = index.sections.flatMap((section) =>
      section.zones.flatMap((zone) => zone.achievements.map((item) => item.name)),
    )
    expect(names).toContain('El guardián del puente de la muerte')
    const search = await readSearchIndex(payload)
    expect(search.achievements).toContainEqual([
      'El guardián del puente de la muerte',
      SLUG,
      'Astrub',
      1,
    ])
    const sitemap = await readSitemapData(payload)
    expect(sitemap.achievementPages.map((page) => page.slug)).toContain(SLUG)
  })
})

describe('un logro con las misiones de cada ciudad solo en el texto', () => {
  const text = (value: string) => ({ type: 'text', text: value, version: 1 })
  const block = (type: string, children: object[], rest: object = {}) => ({
    type,
    version: 1,
    format: '' as const,
    indent: 0,
    direction: null,
    children,
    ...rest,
  })
  const step = (value: number, url: string, title: string) =>
    block(
      'listitem',
      [block('link', [text(title)], { fields: { url, linkType: 'custom', newTab: false } })],
      { value },
    )
  const city = (name: string, ...steps: object[]) => [
    block('paragraph', [text(`${name}:`)]),
    block('list', steps, { listType: 'number', tag: 'ol', start: 1 }),
  ]

  it('las trae con su misión; la de una guía sin publicar, solo con su nombre', async () => {
    await payload.create({
      collection: 'achievement-pages',
      data: {
        name: 'En guardia (prueba)',
        slug: 'en-guardia-prueba',
        state: 'published',
        intro: {
          root: block('root', [
            block('paragraph', [text('Elige tu bando.')]),
            // La dirección vieja perdió la «ñ»: se encuentra por su nombre.
            ...city('Bonta', step(1, '/seis-pies-bajo-tierrra', 'Seis pies bajo tierra.')),
            ...city('Brakmar', step(1, '/el-cazador-cazado', 'El cazador cazado')),
          ]),
        },
        _status: 'published',
      } as never,
    })
    const data = await readAchievementPage(payload, 'en-guardia-prueba')
    expect(data?.page.cities).toMatchObject({
      choice: false,
      paths: [
        { city: 'bonta', rows: [{ title: 'Seis pies bajo tierra', quest: { levelMin: 20 } }] },
        { city: 'brakmar', rows: [{ title: 'El cazador cazado', quest: null }] },
      ],
    })
    const { intro } = data!.page as { intro?: unknown }
    expect(JSON.stringify(intro)).toContain('Elige tu bando.')
    expect(JSON.stringify(intro)).not.toContain('Bonta')
    // Con todo lo que trae una misión enlazada: quien la da y lo que pide su guía.
    expect([...(data?.givers.values() ?? [])].map((npc) => npc.name)).toEqual(['Hupe Esse'])
    expect(data?.guides.map((guide) => guide.slug)).toEqual(['seis-pies-bajo-tierra'])
  })

  it('en el índice de metalogros también salen por ciudad', async () => {
    const { docs } = await payload.find({ collection: 'achievement-groups', limit: 1 })
    await payload.update({
      collection: 'achievement-pages',
      where: { slug: { equals: 'en-guardia-prueba' } },
      data: { group: docs[0]!.id },
    })
    const { sections } = metalogrosIndexView(await readMetalogrosIndex(payload))
    const found = sections
      .flatMap(({ zones }) => zones.flatMap(({ achievements }) => achievements))
      .find(({ href }) => href === '/en-guardia-prueba')
    expect(found?.cities).toEqual([
      {
        city: 'bonta',
        meta: 'Misión 1',
        quests: [
          {
            number: 1,
            title: 'Seis pies bajo tierra',
            href: '/seis-pies-bajo-tierra',
            mark: '1976',
          },
        ],
      },
      { city: 'brakmar', meta: 'Misión 1', quests: [{ number: 1, title: 'El cazador cazado' }] },
    ])
  })

  it('al cambiar una de esas guías, también caduca la página: solo la enlaza el texto', async () => {
    const shown = async (slug: string) =>
      (await pagesShowingGuide({ payload } as never, [], [], [slug])).achievements
    // Aún sin publicar, por su nombre; la de la dirección vieja, igual.
    expect(await shown('el-cazador-cazado')).toEqual(['en-guardia-prueba'])
    expect(await shown('seis-pies-bajo-tierra')).toEqual(['en-guardia-prueba'])
    expect(await shown('otra-guia')).toEqual([])
  })
})
