import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { SlugSource } from '@/app/(frontend)/[slug]/slug-source'

// Qué lee la página de cada documento, en qué orden y con los permisos de quién. Lo publicado, como
// un visitante; la vista previa, el borrador del documento con la cuenta del panel, y lo que enlaza,
// otra vez como un visitante, salvo los hermanos de un logro.

type Args = {
  collection: string
  depth?: number
  draft?: boolean
  overrideAccess?: boolean
  user?: { email: string }
  where?: { id?: { in?: number[] } }
}

const reads = vi.hoisted(() => [] as string[])
const docs = vi.hoisted(() => ({}) as Record<string, { id: number }[]>)
const session = vi.hoisted(() => ({ user: null as { email: string } | null }))
vi.mock('@payload-config', () => ({ default: {} }))
// Como la caché de Next: lo que sale de ella ha pasado por JSON.
vi.mock('next/cache', () => ({
  unstable_cache: (read: () => Promise<unknown>) => async () =>
    JSON.parse(JSON.stringify(await read())),
}))
vi.mock('next/headers', () => ({ headers: async () => new Headers() }))
vi.mock('payload', async (importOriginal) => {
  const read = (args: Args) => {
    const who = args.overrideAccess === false ? (args.user?.email ?? 'visitante') : 'SIN PERMISOS'
    reads.push(`${args.collection} ${args.depth} ${args.draft ? 'borrador' : 'publicado'} ${who}`)
    const wanted = args.where?.id?.in
    return (docs[args.collection] ?? []).filter((doc) => !wanted || wanted.includes(doc.id))
  }
  return {
    ...(await importOriginal<typeof import('payload')>()),
    getPayload: async () => ({
      auth: async () => ({ user: session.user }),
      find: async (args: Args) => ({ docs: read(args) }),
      findByID: async (args: Args) => read(args)[0],
      db: { drizzle: { execute: async () => ({ rows: [{ id: 1 }] }) } },
    }),
  }
})

import { publishedSource } from '@/app/(frontend)/[slug]/slug-source'
import { previewSource } from '@/app/(frontend)/vista-previa/[slug]/preview-data'

const image = { id: 9, url: '/fondo.webp', width: 10, height: 10, alt: '' }
const quest = {
  id: 1,
  dofusId: 10,
  name: 'La misión',
  startPositions: [{ npcId: 7, npcName: 'Otomai' }],
  achievement: { dofusId: 5, position: 1, total: 2 },
  prerequisites: [{ id: 2 }],
  subAreaId: 3,
  stages: [
    {
      objectives: [{ dofusId: 1, text: '{npc,8}', kind: 'bring', monsterId: 4, subAreaId: 3 }],
    },
  ],
}
const second = { ...quest, id: 2, dofusId: 11, prerequisites: [] }
const lexical = (text: string) => ({
  root: { children: [{ type: 'paragraph', children: [{ type: 'text', text }] }] },
})
const DUNGEON = 'Mazmorra de las Arenas'
const guide = {
  id: 1,
  slug: 'pagina',
  title: 'La misión',
  quest,
  background: 9,
  summary: { needs: { notes: `${DUNGEON}\n2 × Ginseng` } },
}
const achievementPage = {
  id: 1,
  slug: 'pagina',
  name: 'El logro',
  state: 'published',
  group: { id: 1, name: 'El metalogro', slug: 'metalogro' },
  // Una fila con dos misiones que el juego pide en dos objetivos: las pide todas.
  achievement: { id: 1, quests: [{ quests: [quest] }, { quests: [second] }] },
  quests: [{ quests: [quest, second] }],
}
const dofusGuide = {
  id: 1,
  slug: 'pagina',
  name: 'Dofus Ocre',
  state: 'published',
  prerequisites: {
    root: {
      children: [
        {
          type: 'paragraph',
          children: [
            {
              type: 'link',
              fields: { url: '/pagina', linkType: 'custom' },
              children: [{ type: 'text', text: 'La misión' }],
            },
          ],
        },
      ],
    },
  },
  rewards: lexical('1 × Ginseng'),
  needs: {
    groups: [{ name: 'mazmorras', rows: [{ blockType: 'needNote', text: lexical(DUNGEON) }] }],
  },
  parts: [
    { blockType: 'dofusAchievement', achievement: 1 },
    { blockType: 'dofusQuest', guide: 1 },
  ],
}
const checklist = {
  id: 1,
  slug: 'pagina',
  name: 'La checklist',
  needsFromGuides: true,
  state: 'published',
  kind: 'steps',
  soulsQuest: 1,
  prerequisites: { groups: [{ rows: [{ text: 'Termina «El logro»' }] }] },
  steps: [
    {
      quests: [{ quest: 1 }],
      achievements: [{ achievement: 1 }],
      captures: [{ id: 1, dofusId: 4 }],
      segments: [{ text: 'Haz «La misión»', guide: 1, kind: 'stop', quest: 1 }],
    },
  ],
}

/** Cada lectura: colección, depth, si pide el borrador y con los permisos de quién. */
const visitor = (...list: [string, number][]) =>
  list.map(([collection, depth]) => `${collection} ${depth} publicado visitante`)
const EXPECTED: Record<keyof SlugSource, { own: [string, number][]; linked: [string, number][] }> =
  {
    guide: {
      own: [['quest-guides', 3]],
      linked: [
        ['quest-guides', 0],
        ['npcs', 1],
        ['quests', 0],
        ['achievement-pages', 1],
        ['dungeons', 1],
        ['media', 0],
        ['achievement-pages', 2],
        ['quest-guides', 1],
        // La cadena del logro: las guías de sus misiones y, con la última, el logro que sigue.
        ['quest-guides', 0],
        ['achievement-pages', 0],
        ['monsters', 1],
        ['items', 1],
        ['quest-guides', 0],
        // Quien da la siguiente misión y el paisaje de donde empieza.
        ['npcs', 1],
        ['media', 0],
      ],
    },
    achievement: {
      own: [
        ['achievement-pages', 2],
        ['achievement-pages', 0],
      ],
      linked: [
        ['quest-guides', 2],
        ['npcs', 1],
        ['items', 1],
        ['dungeons', 1],
        ['monsters', 1],
        ['subareas', 1],
        // El mapa, y el logro que sigue en su metalogro.
        ['subareas', 1],
        ['achievement-pages', 0],
      ],
    },
    dofus: {
      own: [['dofus-guides', 2]],
      linked: [
        ['achievement-pages', 2],
        ['quest-guides', 1],
        ['dofus-guides', 2],
        ['dungeons', 1],
        ['checklists', 0],
        // Las misiones de Prerrequisitos: quién las da y dónde.
        ['quest-guides', 1],
        ['quest-guides', 0],
        ['monsters', 1],
        ['items', 1],
        ['quest-guides', 0],
        ['achievement-pages', 2],
        ['achievement-pages', 0],
        ['quest-guides', 0],
        // El paisaje de donde empieza cada misión.
        ['subareas', 1],
        ['npcs', 1],
      ],
    },
    sitePage: { own: [['pages', 2]], linked: [] },
    checklist: {
      own: [['checklists', 3]],
      linked: [
        ['quest-guides', 0],
        ['achievement-pages', 0],
        ['quests', 0],
        ['quests', 0],
        ['checklists', 0],
        ['quests', 0],
        ['achievements', 0],
        ['quest-guides', 0],
        ['checklists', 1],
        // Lo que piden las guías de sus misiones, para «Necesitarás».
        ['quest-guides', 2],
        ['quests', 0],
        ['quests', 0],
        ['quests', 0],
        ['quest-guides', 0],
        ['achievement-pages', 0],
        ['achievements', 1],
        ['monsters', 1],
        ['subareas', 0],
        ['dungeons', 0],
        ['items', 1],
        ['npcs', 0],
      ],
    },
    checklistDetails: {
      own: [['checklists', 0]],
      linked: [
        ['quests', 0],
        ['npcs', 0],
        ['subareas', 0],
      ],
    },
  }

const load = async (source: SlugSource, name: keyof SlugSource) => {
  reads.length = 0
  const page = await source[name]('pagina')
  return { page, reads: [...reads] }
}

const NAMES = Object.keys(EXPECTED) as (keyof SlugSource)[]

describe('lo que lee la página de un documento', () => {
  beforeEach(() => {
    session.user = { email: 'panel' }
    Object.assign(docs, {
      'quest-guides': [guide],
      'achievement-pages': [achievementPage],
      'dofus-guides': [dofusGuide],
      pages: [{ id: 1, slug: 'pagina', title: 'La página', state: 'published' }],
      checklists: [checklist],
      quests: [quest, second],
      achievements: [{ id: 1, name: 'El logro', icon: image }],
      npcs: [{ id: 1, dofusId: 7, name: 'Otomai' }],
      items: [{ id: 1, dofusId: 1, name: 'Ginseng' }],
      monsters: [{ id: 1, dofusId: 4, name: 'Jefe', image, subAreaId: 3 }],
      dungeons: [{ id: 1, name: 'Mazmorra de las Arenas', bosses: [{ id: 1, name: 'Jefe' }] }],
      subareas: [{ id: 1, dofusId: 3, name: 'Subzona', background: image }],
      media: [image],
    })
  })
  it('están todas las lecturas de una página', () => {
    expect(NAMES).toEqual(Object.keys(publishedSource))
    expect(NAMES).toEqual(Object.keys(previewSource))
  })

  it.each(NAMES)('%s: lo publicado, como un visitante y en este orden', async (name) => {
    const { own, linked } = EXPECTED[name]
    expect((await load(publishedSource, name)).reads).toEqual(visitor(...own, ...linked))
  })

  it.each(NAMES)('%s: la vista previa pide el borrador con la cuenta del panel', async (name) => {
    const { own, linked } = EXPECTED[name]
    expect((await load(previewSource, name)).reads).toEqual([
      ...own.map(([collection, depth]) => `${collection} ${depth} borrador panel`),
      ...visitor(...linked),
    ])
  })

  it.each(NAMES)('%s: sin sesión del panel, la vista previa no lee nada', async (name) => {
    session.user = null
    expect(await load(previewSource, name)).toEqual({ page: null, reads: [] })
  })

  it.each([
    ['achievement', ['givers', 'noteItems', 'dungeonBosses', 'subAreas']],
    [
      'dofus',
      [
        'achievements',
        'questGuides',
        'guideByQuest',
        'sharedQuests',
        'givers',
        'dungeonBosses',
        'noteItems',
        'prerequisiteGuides',
        'questPlaces',
      ],
    ],
  ] as const)(
    '%s: lo que pasa por la caché como pares vuelve a ser un mapa',
    async (name, maps) => {
      const published = (await load(publishedSource, name)).page as unknown as Record<
        string,
        unknown
      >
      const preview = (await load(previewSource, name)).page as unknown as Record<string, unknown>
      const isMap = ([, value]: [string, unknown]) => value instanceof Map
      expect(
        Object.entries(published)
          .filter(isMap)
          .map(([key]) => key)
          .sort(),
      ).toEqual([...maps].sort())
      for (const key of maps) {
        expect((published[key] as Map<unknown, unknown>).size).toBeGreaterThan(0)
        expect(preview[key]).toEqual(published[key])
      }
      expect([published.preview, preview.preview]).toEqual([false, true])
    },
  )

  it('la guía guarda los jefes y los objetos como pares, que se juntan al pintar', async () => {
    const { page } = await load(publishedSource, 'guide')
    expect(page).toMatchObject({
      preview: false,
      sharedQuests: [10, 11],
      dungeonBosses: [['mazmorra de las arenas', { id: 9 }]],
      noteItems: [['ginseng', { name: 'Ginseng' }]],
    })
  })
})
