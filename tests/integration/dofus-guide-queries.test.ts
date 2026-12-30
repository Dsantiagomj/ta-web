import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { readGuide } from '@/lib/guides/published'
import { metalogrosIndexView } from '@/lib/achievements/metalogros'
import { achievementPageView } from '@/lib/achievements/page'
import {
  readAchievementPage,
  readMetalogrosIndex,
  readSharedQuests,
} from '@/lib/achievements/queries'
import { dofusGuideView } from '@/lib/dofus-guides/page'
import {
  readDofusGuide,
  readDofusList,
  readDofusQuestRows,
  readDofusSteps,
  readSharedDungeons,
} from '@/lib/dofus-guides/queries'
import { linkHref } from '@/lib/guides/rich-links'
import { buildPlannerData } from '@/lib/planner/queries'
import type { User } from '@/payload-types'

import { createPanelUser, startPayload, tinyPng } from './payload'

// Lo que lee la página de una guía de Dofus, como un visitante (overrideAccess: false): solo
// lo publicado, y una guía En preparación no tiene página. Con la vista previa del panel, sí.
// Lo que enlaza (logros, guías) siempre como un visitante: lo sin publicar no sale.

let payload: Payload
let editor: User
const ids = { page: 0, hidden: 0, loose: 0, draftGuide: 0, bossImage: 0 }

async function cleanUp() {
  await payload.delete({ collection: 'dofus-guides', where: { slug: { like: 'prueba-dq' } } })
  await payload.delete({ collection: 'achievement-pages', where: { slug: { like: 'prueba-dq' } } })
  await payload.delete({
    collection: 'achievements',
    where: { dofusId: { in: [929001, 929002, 929003, 929004] } },
  })
  await payload.delete({ collection: 'achievement-groups', where: { slug: { like: 'prueba-dq' } } })
  await payload.delete({ collection: 'quest-guides', where: { slug: { like: 'prueba-dq' } } })
  await payload.delete({
    collection: 'quests',
    where: { dofusId: { in: [929101, 929102, 929103, 929104, 929105, 929106] } },
  })
  await payload.delete({ collection: 'npcs', where: { dofusId: { equals: 929201 } } })
  await payload.delete({ collection: 'dungeons', where: { dofusId: { equals: 929301 } } })
  await payload.delete({ collection: 'monsters', where: { dofusId: { equals: 929302 } } })
  await payload.delete({ collection: 'items', where: { dofusId: { equals: 929401 } } })
  await payload.delete({ collection: 'subareas', where: { dofusId: { equals: 929501 } } })
  await payload.delete({ collection: 'media', where: { alt: { equals: 'Jefazo Dqprueba' } } })
}

/** Una nota de Necesitarás como la guarda el editor del panel: un párrafo. */
const needNote = (text: string) => ({
  blockType: 'needNote' as const,
  text: {
    root: {
      type: 'root',
      direction: null,
      format: '' as const,
      indent: 0,
      version: 1,
      children: [
        {
          type: 'paragraph',
          direction: null,
          format: '',
          indent: 0,
          version: 1,
          textFormat: 0,
          children: [
            { type: 'text', text, format: 0, detail: 0, mode: 'normal', style: '', version: 1 },
          ],
        },
      ],
    },
  },
})

/** Un párrafo que es solo un enlace a una página de la web, como un prerrequisito de Torre. */
const siteLink = (url: string, label: string) => {
  const { text } = needNote(label)
  const [paragraph] = text.root.children
  const link = {
    type: 'link',
    version: 3,
    direction: null,
    format: '',
    indent: 0,
    fields: { url, linkType: 'custom', newTab: false },
    children: paragraph!.children,
  }
  return { root: { ...text.root, children: [{ ...paragraph!, children: [link] }] } }
}

beforeAll(async () => {
  payload = await startPayload()
  await cleanUp()
  editor = await createPanelUser(payload)
  await payload.create({ collection: 'npcs', data: { dofusId: 929201, name: 'Meriana' } })
  const [pesca, heroe, luces] = [
    await payload.create({
      collection: 'quests',
      data: {
        dofusId: 929101,
        name: 'A la pesca',
        levelMin: 180,
        startPositions: [{ npcId: 929201, subAreaId: 929501 }],
      },
    }),
    await payload.create({
      collection: 'quests',
      data: { dofusId: 929102, name: 'El héroe', levelMin: 190 },
    }),
    await payload.create({
      collection: 'quests',
      data: { dofusId: 929103, name: 'Luces', levelMin: 160 },
    }),
  ]
  const achievement = await payload.create({
    collection: 'achievements',
    data: { dofusId: 929001, name: '¡Plof!' },
  })
  const hidden = await payload.create({
    collection: 'achievements',
    data: { dofusId: 929002, name: 'Sin publicar' },
  })
  ids.page = (
    await payload.create({
      collection: 'achievement-pages',
      data: {
        achievement: achievement.id,
        name: '¡Plof!',
        slug: 'prueba-dq-plof',
        state: 'published',
        _status: 'published',
        quests: [
          { name: 'A la pesca', quests: [pesca.id] },
          { name: 'El héroe', quests: [heroe.id] },
        ],
      },
    })
  ).id
  ids.hidden = (
    await payload.create({
      collection: 'achievement-pages',
      data: {
        achievement: hidden.id,
        name: 'Sin publicar',
        slug: 'prueba-dq-oculto',
        state: 'published',
        _status: 'draft',
      },
      draft: true,
    })
  ).id
  await payload.create({
    collection: 'quest-guides',
    data: { title: 'A la pesca', slug: 'prueba-dq-pesca', quest: pesca.id, _status: 'published' },
  })
  ids.loose = (
    await payload.create({
      collection: 'quest-guides',
      data: { title: 'Luces', slug: 'prueba-dq-luces', quest: luces.id, _status: 'published' },
    })
  ).id
  ids.draftGuide = (
    await payload.create({
      collection: 'quest-guides',
      data: { title: 'Borrador', slug: 'prueba-dq-borrador', _status: 'draft' },
      draft: true,
    })
  ).id

  // Una mazmorra con su jefe, y el jefe con su imagen: las notas de Mazmorras la nombran.
  const image = await payload.create({
    collection: 'media',
    data: { alt: 'Jefazo Dqprueba' },
    file: tinyPng(),
  })
  ids.bossImage = image.id
  await payload.create({
    collection: 'subareas',
    data: { dofusId: 929501, name: 'Subzona Dqprueba', background: image.id },
  })
  const boss = await payload.create({
    collection: 'monsters',
    data: { dofusId: 929302, name: 'Jefazo Dqprueba', image: image.id },
  })
  await payload.create({
    collection: 'dungeons',
    data: { dofusId: 929301, name: 'Antro de Prueba Dqjefe', bosses: [boss.id] },
  })

  await payload.create({
    collection: 'items',
    data: { dofusId: 929401, name: 'Domakuro Dqprueba', iconId: null },
  })

  const base = { level: 180, _status: 'published' as const }
  await payload.create({
    collection: 'dofus-guides',
    data: {
      ...base,
      name: 'Dofus de prueba',
      slug: 'prueba-dq-abisal',
      order: 1,
      state: 'published',
      prerequisites: siteLink('/prueba-dq-pesca', 'A la pesca'),
      rewards: needNote('1 x Domakuro Dqprueba.').text,
      needs: {
        groups: [
          { name: 'combates', rows: [needNote('Un par de combates.')] },
          {
            name: 'mazmorras',
            rows: [
              needNote('1 x Mazmorra Jefazo Dqprueba.'),
              needNote('1 x Antro de Prueba Dqjefe.'),
              needNote('Mazmorras nivel 200'),
            ],
          },
        ],
      },
      parts: [
        { blockType: 'dofusAchievement', achievement: ids.page },
        { blockType: 'dofusAchievement', achievement: ids.hidden },
        {
          blockType: 'dofusQuests',
          title: 'Sueltas',
          quests: [{ guide: ids.loose, note: '(solo empezarla)' }, { guide: ids.draftGuide }],
        },
      ],
    },
  })
  await payload.create({
    collection: 'dofus-guides',
    data: {
      ...base,
      name: 'Dofus en preparación',
      slug: 'prueba-dq-jyfus',
      order: 2,
      state: 'preparing',
    },
  })
})

afterAll(async () => {
  await cleanUp()
})

describe('readDofusGuide', () => {
  it('cada misión trae el paisaje de donde empieza, y la de Prerrequisitos quién la da', async () => {
    const data = await readDofusGuide(payload, 'prueba-dq-abisal')
    const view = dofusGuideView({ ...data!, siteUrl: 'https://torrentearcano.com' })
    const [pesca, heroe] = view.stops[0]!.quests
    expect(pesca!.scene?.src).toBeTruthy()
    expect(heroe).not.toHaveProperty('scene')
    expect(view.prerequisites).toEqual([
      expect.objectContaining({
        kind: 'quest',
        label: 'A la pesca',
        href: '/prueba-dq-pesca',
        meta: 'Nivel 180',
      }),
    ])
  })

  it('trae la guía con sus logros publicados, sus misiones, sus guías y quién las da', async () => {
    const data = await readDofusGuide(payload, 'prueba-dq-abisal')
    expect(data?.guide.name).toBe('Dofus de prueba')
    // El logro sin publicar no llega: la página no lo pinta.
    expect([...data!.achievements.keys()]).toEqual([ids.page])
    expect([...data!.questGuides.keys()]).toEqual([ids.loose])
    expect([...data!.guideByQuest.values()]).toEqual([{ slug: 'prueba-dq-pesca' }])
    expect([...data!.givers.keys()]).toEqual([929201])
  })

  it('trae la imagen del jefe de cada mazmorra de Necesitarás, por la clave de la nota', async () => {
    const data = await readDofusGuide(payload, 'prueba-dq-abisal')
    // Por su jefe y, en el grupo Mazmorras, por el nombre de la mazmorra aunque no diga
    // «Mazmorra». La que no nombra ninguna, y el combate, no están.
    expect([...data!.dungeonBosses.keys()].sort()).toEqual([
      'antro de prueba dqjefe',
      'mazmorra jefazo dqprueba',
    ])
    const found = data!.dungeonBosses.get('mazmorra jefazo dqprueba')
    expect(typeof found === 'object' && found?.id).toBe(ids.bossImage)
  })

  it('trae los objetos que nombran las líneas de Recompensas, por la clave de su nombre', async () => {
    const data = await readDofusGuide(payload, 'prueba-dq-abisal')
    expect([...data!.noteItems!.keys()]).toEqual(['domakuro dqprueba'])
  })

  it('una guía En preparación no tiene página para un visitante; sí en la vista previa', async () => {
    expect(await readDofusGuide(payload, 'prueba-dq-jyfus')).toBeNull()
    const preview = await readDofusGuide(payload, 'prueba-dq-jyfus', { preview: { user: editor } })
    expect(preview?.guide.state).toBe('preparing')
  })

  it('un slug que no es de guía no consulta nada', async () => {
    expect(await readDofusGuide(payload, 'Guías Dofus')).toBeNull()
  })
})

describe('misiones hechas (QUEST-2)', () => {
  it('las misiones de la guía llevan su ID de DofusDB, la clave del progreso', async () => {
    const data = await readDofusGuide(payload, 'prueba-dq-abisal')
    expect(data!.questGuides.get(ids.loose)?.quest?.dofusId).toBe(929103)
  })

  it('readDofusQuestRows: las filas de cada Dofus publicado con sus misiones de DofusDB', async () => {
    const rows = await readDofusQuestRows(payload)
    const list = await readDofusList(payload)
    const id = (slug: string) => list.find((doc) => doc.slug === slug)!.id
    // Las del logro publicado y la guía suelta publicada; ni el logro oculto ni el borrador.
    expect(rows.get(id('prueba-dq-abisal'))).toEqual([[929101], [929102], [929103]])
    expect(rows.has(id('prueba-dq-jyfus'))).toBe(false)
  })

  it('readDofusSteps: el camino de cada Dofus publicado, sin lo que un visitante no ve', async () => {
    const { steps } = await readDofusSteps(payload)
    const list = await readDofusList(payload)
    const id = (slug: string) => list.find((doc) => doc.slug === slug)!.id
    // Un solo logro visible: sus misiones, cada una en su sitio de la guía, y la suelta aparte.
    expect(steps.get(id('prueba-dq-abisal'))).toEqual({
      title: '¡Plof!',
      href: '/prueba-dq-plof',
      steps: [
        { name: 'A la pesca', href: '/prueba-dq-abisal#m1' },
        { name: 'El héroe', href: '/prueba-dq-abisal#m2' },
      ],
      more: 1,
    })
    expect(steps.has(id('prueba-dq-jyfus'))).toBe(false)
  })
})

describe('readDofusList', () => {
  it('lista los Dofus en el orden de Torre con sus logros y misiones', async () => {
    const list = (await readDofusList(payload)).filter((doc) => doc.slug.startsWith('prueba-dq'))
    expect(list.map((doc) => [doc.slug, doc.state, doc.achievements, doc.quests])).toEqual([
      // Ni el logro sin publicar ni la guía en borrador cuentan.
      ['prueba-dq-abisal', 'published', 1, 3],
      ['prueba-dq-jyfus', 'preparing', 0, 0],
    ])
  })
})

describe('las misiones que Torre escribe para un logro', () => {
  beforeAll(async () => {
    await payload.create({
      collection: 'dofus-guides',
      data: {
        level: 60,
        _status: 'published',
        name: 'Dofus con lista de Torre',
        slug: 'prueba-dq-torre',
        order: 3,
        state: 'published',
        parts: [
          {
            blockType: 'dofusAchievement',
            achievement: ids.page,
            pageQuests: false,
            ownQuests: [
              { title: 'Luces, como lo escribe Torre', guides: [ids.loose] },
              { title: 'Una misión sin guía' },
            ],
          },
        ],
      },
    })
  })

  it('la página trae las guías de sus filas, con su misión, para el PNJ y el nivel', async () => {
    const data = await readDofusGuide(payload, 'prueba-dq-torre')
    expect([...data!.questGuides.keys()]).toEqual([ids.loose])
    expect(data!.questGuides.get(ids.loose)?.quest).toMatchObject({ levelMin: 160 })
  })

  it('la lista cuenta sus filas, no las de la página de logro', async () => {
    const list = await readDofusList(payload)
    const torre = list.find((doc) => doc.slug === 'prueba-dq-torre')
    expect([torre?.achievements, torre?.quests]).toEqual([1, 2])
  })

  it('readDofusQuestRows toma sus filas, con la misión de la guía; la que no tiene guía no cuenta', async () => {
    const torre = (await readDofusList(payload)).find((doc) => doc.slug === 'prueba-dq-torre')!
    expect((await readDofusQuestRows(payload)).get(torre.id)).toEqual([[929103]])
  })

  it('una fila con una guía sin misión es la de su nombre en la página del logro', async () => {
    // Como «Misión de clase», que enlaza la página con la lista de todas.
    const list = await payload.create({
      collection: 'quest-guides',
      data: { title: 'El héroe', slug: 'prueba-dq-heroes', _status: 'published' },
    })
    const guide = await payload.create({
      collection: 'dofus-guides',
      data: {
        level: 60,
        _status: 'published',
        name: 'Dofus con una lista de misiones',
        slug: 'prueba-dq-heroico',
        order: 4,
        state: 'published',
        parts: [
          {
            blockType: 'dofusAchievement',
            achievement: ids.page,
            pageQuests: false,
            ownQuests: [{ title: 'El héroe', guides: [list.id] }],
          },
        ],
      },
    })
    expect((await readDofusQuestRows(payload)).get(guide.id)).toEqual([[929102]])
    const data = (await readDofusGuide(payload, 'prueba-dq-heroico'))!
    const [stop] = dofusGuideView({ ...data, siteUrl: 'https://ta.test' }).stops
    expect(stop!.quests).toMatchObject([
      { title: 'El héroe', href: '/prueba-dq-heroes', questIds: [929102] },
    ])
    await payload.delete({ collection: 'dofus-guides', id: guide.id })
    await payload.delete({ collection: 'quest-guides', id: list.id })
  })
})

describe('la checklist de la guía', () => {
  const created: number[] = []
  afterAll(async () => {
    for (const id of created) await payload.delete({ collection: 'checklists', id })
  })

  it('trae la checklist publicada en la web que apunta a su Dofus; En preparación, ninguna', async () => {
    const guide = (await readDofusGuide(payload, 'prueba-dq-abisal'))!.guide
    const checklist = (slug: string, state: 'published' | 'preparing', order: number) =>
      payload.create({
        collection: 'checklists',
        data: {
          name: `Checklist ${slug}`,
          slug,
          state,
          order,
          dofusGuide: guide.id,
          legacyHref: `https://www.torrentearcano.com/${slug}`,
          _status: 'published',
        },
      })
    created.push((await checklist('prueba-dq-lista-preparando', 'preparing', 901)).id)
    expect((await readDofusGuide(payload, 'prueba-dq-abisal'))!.checklist).toBeUndefined()
    created.push((await checklist('prueba-dq-lista', 'published', 902)).id)
    expect((await readDofusGuide(payload, 'prueba-dq-abisal'))!.checklist).toEqual({
      slug: 'prueba-dq-lista',
    })
    expect((await readDofusSteps(payload)).steps.get(guide.id)!.checklist).toBe('/prueba-dq-lista')
  })
})

describe('un enlace interno del texto a una página de logro', () => {
  it('trae su slug, para que el enlace lleve a /<slug>', async () => {
    const link = {
      type: 'link',
      version: 3,
      fields: { linkType: 'internal', doc: { relationTo: 'achievement-pages', value: ids.page } },
      children: [
        {
          type: 'text',
          version: 1,
          text: '¡Plof!',
          format: 0,
          detail: 0,
          mode: 'normal',
          style: '',
        },
      ],
      direction: null,
      format: '',
      indent: 0,
    }
    const paragraph = { type: 'paragraph', version: 1, direction: null, format: '', indent: 0 }
    await payload.create({
      collection: 'dofus-guides',
      data: {
        level: 50,
        _status: 'published',
        name: 'Dofus con enlace',
        slug: 'prueba-dq-enlace',
        order: 4,
        state: 'published',
        intro: {
          root: { ...paragraph, type: 'root', children: [{ ...paragraph, children: [link] }] },
        },
      } as never,
    })
    const guide = (await readDofusGuide(payload, 'prueba-dq-enlace'))!.guide
    const intro = guide.intro as unknown as { root: { children: { children: (typeof link)[] }[] } }
    const stored = intro.root.children[0]!.children[0]!
    expect(linkHref(stored.fields as Parameters<typeof linkHref>[0])).toBe('/prueba-dq-plof')
  })
})

// «El safari de almas» de Trofeo de caza: el juego pide cuatro misiones, cada una en su objetivo;
// Torre las junta en una fila y las explica en una sola guía.
describe('las misiones que un logro pide juntas (readSharedQuests)', () => {
  const quest = async (dofusId: number) =>
    (await payload.find({ collection: 'quests', where: { dofusId: { equals: dofusId } } })).docs[0]!
      .id
  let hunt: number[] = []

  beforeAll(async () => {
    hunt = []
    for (const dofusId of [929104, 929105, 929106]) {
      const { id } = await payload.create({
        collection: 'quests',
        data: { dofusId, name: `Safari ${dofusId}` },
      })
      hunt.push(id)
    }
    const achievement = await payload.create({
      collection: 'achievements',
      data: {
        dofusId: 929003,
        name: 'Trofeo',
        quests: hunt.map((id, index) => ({ name: `Safari ${index}`, quests: [id] })),
        objectives: hunt.map((_, index) => ({ name: `Safari ${index}` })),
      },
    })
    const group = await payload.create({
      collection: 'achievement-groups',
      data: { name: 'Dqprueba', slug: 'prueba-dq-grupo', state: 'published', _status: 'published' },
    })
    const classes = [await quest(929101), await quest(929103)]
    const job = await payload.create({
      collection: 'achievements',
      data: { dofusId: 929004, name: 'De clase', quests: [{ name: 'De clase', quests: classes }] },
    })
    for (const [slug, logro, quests] of [
      ['prueba-dq-trofeo', achievement.id, hunt],
      ['prueba-dq-clase', job.id, classes],
    ] as const) {
      await payload.create({
        collection: 'achievement-pages',
        data: {
          achievement: logro,
          name: slug,
          slug,
          group: group.id,
          state: 'published',
          _status: 'published',
          quests: [{ name: 'Una fila', quests: [...quests] }],
        },
      })
    }
    const guide = await payload.create({
      collection: 'quest-guides',
      data: { title: 'Safari', slug: 'prueba-dq-safari', quest: hunt[0]!, _status: 'published' },
    })
    await payload.create({
      collection: 'dofus-guides',
      data: {
        level: 60,
        _status: 'published',
        name: 'Dofus del safari',
        slug: 'prueba-dq-saurio',
        order: 4,
        state: 'published',
        parts: [
          {
            blockType: 'dofusQuests',
            quests: ['Una', 'Dos', 'Tres'].map((title) => ({ title, guide: guide.id })),
          },
        ],
      },
    })
  })

  it('las de la fila van juntas si una sola guía publicada las explica; la de clase, no', async () => {
    const shared = await readSharedQuests(payload, [hunt[0]!, await quest(929101)])
    const set = { ids: [929104, 929105, 929106], oneGuide: true }
    expect([...shared]).toEqual(set.ids.map((id) => [id, set]))
    expect((await readSharedQuests(payload, [])).size).toBe(0)
  })

  it('la guía las lleva todas; la de una misión suelta, ninguna de más', async () => {
    expect((await readGuide('prueba-dq-safari'))?.sharedQuests).toEqual([929104, 929105, 929106])
    expect(await readGuide('prueba-dq-pesca')).not.toHaveProperty('sharedQuests')
  })

  it('la página del logro pide todas en su fila; la de clase, cualquiera', async () => {
    const card = async (slug: string) => {
      const data = await readAchievementPage(payload, slug)
      return achievementPageView({ ...data!, siteUrl: 'https://torrentearcano.com' }).quests[0]
    }
    expect(await card('prueba-dq-trofeo')).toMatchObject({
      questIds: [929104, 929105, 929106],
      allQuests: true,
      href: '/prueba-dq-safari',
    })
    expect(await card('prueba-dq-clase')).not.toHaveProperty('allQuests')
  })

  it('el índice de metalogros pide todas las de la fila; en la de clase, cualquiera', async () => {
    const view = metalogrosIndexView(await readMetalogrosIndex(payload))
    const zone = view.sections.flatMap((s) => s.zones).find((z) => z.name === 'Dqprueba')!
    const rows = Object.fromEntries(zone.achievements.map((a) => [a.name, [a.rows, a.more]]))
    expect(rows).toEqual({
      'prueba-dq-trofeo': ['929104+929105+929106', undefined],
      // Sin objetivos del juego en la prueba: nunca completo.
      'prueba-dq-clase': ['929101,929103', true],
    })
  })

  it('las filas que enlazan esa guía las marcan todas, y el Dofus las cuenta una vez', async () => {
    const data = await readDofusGuide(payload, 'prueba-dq-saurio')
    const view = dofusGuideView({ ...data!, siteUrl: 'https://torrentearcano.com' })
    const cards = view.stops.flatMap((stop) => stop.quests)
    const all = { questIds: [929104, 929105, 929106], allQuests: true }
    expect(cards).toHaveLength(3)
    for (const card of cards) expect(card).toMatchObject(all)
    expect((await readDofusQuestRows(payload)).get(data!.guide.id)).toEqual([
      [929104],
      [929105],
      [929106],
    ])
  })

  it('el planificador lleva las que no tienen guía a la que las explica', async () => {
    const { quests } = await buildPlannerData(payload)
    expect([929104, 929105, 929106].map((id) => quests[id]?.slug)).toEqual(
      Array(3).fill('prueba-dq-safari'),
    )
  })

  it('con otra guía para una de ellas, cada guía es solo la suya', async () => {
    await payload.create({
      collection: 'quest-guides',
      data: { title: 'Safari 2', slug: 'prueba-dq-dos', quest: hunt[1]!, _status: 'published' },
    })
    expect((await readSharedQuests(payload, [hunt[0]!])).get(929104)?.oneGuide).toBe(false)
  })
})

describe('readSharedDungeons', () => {
  const shared = async () =>
    (await readSharedDungeons(payload)).filter(({ dofus }) =>
      dofus.some((slug) => slug.startsWith('prueba-dq')),
    )
  const asks = (slug: string, notes: string[]) =>
    payload.create({
      collection: 'dofus-guides',
      data: {
        level: 100,
        _status: 'published',
        name: slug,
        slug,
        order: 4,
        state: 'published',
        needs: { groups: [{ name: 'mazmorras', rows: notes.map(needNote) }] },
      },
    })

  it('una mazmorra que solo pide un Dofus, aunque la nombre dos veces, no sale', async () => {
    expect(await shared()).toEqual([])
  })

  it('la que depende del nivel no cuenta', async () => {
    await asks('prueba-dq-niveles', [
      'Nivel 80 al 114: Antro de Prueba Dqjefe.',
      'Nivel 115+: Otra mazmorra.',
    ])
    expect(await shared()).toEqual([])
  })

  it('la que piden dos, por su jefe, con su imagen y en el orden de Torre', async () => {
    await asks('prueba-dq-comparte', ['1 x Antro de Prueba Dqjefe.'])
    const [one, ...rest] = await shared()
    expect(rest).toEqual([])
    expect(one).toMatchObject({
      name: 'Jefazo Dqprueba',
      dofus: ['prueba-dq-abisal', 'prueba-dq-comparte'],
    })
    expect(one!.figure).toBeUndefined()
    expect(one!.image).toBeTruthy()
  })
})
