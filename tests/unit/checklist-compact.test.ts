import { describe, expect, it } from 'vitest'

import { CACHE_ENTRY_LIMIT, cacheEntrySize } from '@/lib/checklists/cache-size'
import { compactChecklistData } from '@/lib/checklists/compact'
import { checklistView, type ChecklistData } from '@/lib/checklists/page'
import { soulsView, type SoulsReadData } from '@/lib/checklists/souls'
import type { Checklist } from '@/payload-types'

// La página de una checklist lee lo publicado con unstable_cache (src/lib/checklists/published.ts),
// y Next no guarda una entrada de más de 2 MB: la deja pasar y sigue sirviendo la vieja. La de la
// progresión del 1 al 200 llegó a 2,9 MB con los documentos de Media enteros en cada objeto,
// jefe, banner y PNJ. Lo que se guarda es lo que pinta la página, ni una línea menos.

const NEXT_DATA_CACHE_LIMIT = CACHE_ENTRY_LIMIT
/**
 * Tres cuartos del límite para una checklist de 300 pasos: sitio para que crezca. Con los
 * documentos de Media enteros, esta misma checklist pasa de 3 MB.
 */
const BUDGET = NEXT_DATA_CACHE_LIMIT * 0.75

const empty = {
  url: null,
  width: null,
  height: null,
  mimeType: null,
  filesize: null,
  filename: null,
}

/** Un documento de Media como lo puebla Payload: con todos sus campos y sus ocho tamaños. */
const media = (id: number, name: string, width = 128, height = 128) => {
  const variant = (format: 'avif' | 'webp') => ({
    url: `/api/media/file/${name}-${width}x${height}.${format}`,
    width,
    height,
    mimeType: `image/${format}`,
    filesize: 3404,
    filename: `${name}-${width}x${height}.${format}`,
  })
  return {
    id,
    alt: `Imagen ${name}`,
    credits: null,
    gameAsset: `dofusdb-item-image:${id}`,
    originalUrl: null,
    prefix: '',
    _objectKey: null,
    updatedAt: '2026-11-07T12:01:18.494Z',
    createdAt: '2026-11-07T12:01:17.599Z',
    url: `/api/media/file/${name}.png`,
    thumbnailURL: `/api/media/file/${name}-${width}x${height}.webp`,
    filename: `${name}.png`,
    mimeType: 'image/png',
    filesize: 13825,
    width,
    height,
    focalX: 50,
    focalY: 50,
    sizes: {
      'avif-480': variant('avif'),
      'webp-480': variant('webp'),
      'avif-800': empty,
      'webp-800': empty,
      'avif-1200': empty,
      'webp-1200': empty,
      'avif-1600': empty,
      'webp-1600': empty,
    },
  }
}

const noCorrection = { name: null, level: null, image: null, hidden: null }

const quest = (id: number) => ({ id, dofusId: id + 1000, name: `Misión ${id}`, levelMin: 20 })
const item = (id: number) => ({
  id,
  correction: noCorrection,
  dofusId: id + 5000,
  name: `Objeto ${id}`,
  image: media(20000 + id, `item-${id}`),
})
const monster = (id: number) => ({
  id,
  correction: noCorrection,
  dofusId: id + 4000,
  name: `Jefe ${id}`,
  image: media(30000 + id, `monster-${id}`),
})
const npc = (id: number) => ({
  id,
  correction: noCorrection,
  name: `PNJ ${id}`,
  renderRight: media(40000 + id, `pnj-${id}`, 702, 720),
})

const objective = (id: number, at: number) => ({
  id: `objective-${id}-${at}`,
  dofusId: id * 10 + at,
  kind: at % 2 ? 'bring' : 'free',
  npcId: 6309,
  monsterId: null,
  itemId: 1882,
  quantity: 1,
  mapId: 217318404,
  x: -32,
  y: -57,
  subAreaId: 975,
  text: at % 2 ? 'Entrégale a {npc,6309}: 1 x {item,1882}' : 'Habla con el maestro del templo',
})

/** Un paso con lo que lleva uno de la progresión: misiones, Necesitarás, jefe, PNJ y banner. */
const step = (n: number) => ({
  id: `row-${n}`,
  stepId: `paso-${n}`,
  legacyNumber: n,
  zone: `Niv. ${n} · Amakna`,
  section: n % 20 === 1 ? { title: `Nivel ${n} a ${n + 19}`, intro: null } : { title: null },
  segments: [
    {
      id: `segment-${n}`,
      kind: 'plain',
      text: `Haz «Misión ${n}», «Misión ${n + 1}» y «Misión ${n + 2}» en la zona del paso ${n}, y vuelve al templo a por la recompensa.`,
      quest: null,
      closes: [],
    },
    ...(n % 3 === 0
      ? [{ id: `stop-${n}`, kind: 'stop', text: 'Detente aquí', quest: quest(n), closes: [] }]
      : []),
  ],
  quests: [0, 1, 2].map((at) => ({
    id: `quest-row-${n}-${at}`,
    quest: quest(n + at),
    kind: at === 2 ? 'optional' : 'mandatory',
    optionalDoneBy: null,
    note: null,
    label: null,
    alternatives: [],
  })),
  achievements: [
    { id: `achievement-${n}`, achievement: { id: n, name: `Logro ${n}` }, mode: 'all', on: [] },
  ],
  needs: [0, 1].map((at) => ({
    id: `need-${n}-${at}`,
    item: item(n * 2 + at),
    quantity: 3,
    category: 'resources',
    countsInTotal: true,
    reusable: null,
    alternatives: [],
    label: null,
    note: at ? 'Para fabricar con pescador nivel 1' : null,
    group: null,
    quests: [quest(n), quest(n + 1)],
  })),
  bosses: [monster(n)],
  dofus: [],
  figure: { npc: npc(n), image: null, name: null, role: 'Inicia el paso' },
  icon: media(50000 + n, `icon-${n}`),
  banner: media(60000 + n, `banner-${n}`, 800, 347),
  closes: [],
  updates: [],
  note: null,
})

const STEPS = 300

/** Una checklist del tamaño de la progresión del 1 al 200, con lo que lee su página. */
const progression = (): Omit<ChecklistData, 'siteUrl'> => {
  const steps = Array.from({ length: STEPS }, (_, index) => step(index + 1))
  return {
    checklist: {
      id: 6,
      name: 'Checklist de progresión',
      slug: 'checklist-progresion',
      state: 'published',
      kind: 'steps',
      order: 1,
      description: 'Del nivel 1 al 200.',
      dofusGuide: null,
      card: { scene: media(70000, 'scene', 800, 600), npc: null, crown: [] },
      prerequisites: { intro: null, groups: [], notes: [], needs: [] },
      steps,
      legacy: { prefix: 'progresion:' },
      // Lo que la importación guardó para no pisar lo que Torre cambie: la página no lo lee.
      importSnapshot: { steps: steps.map(({ segments, zone }) => ({ segments, zone })) },
      contentUpdatedAt: null,
      updatedAt: '2026-11-29T12:00:00.000Z',
      createdAt: '2026-11-20T12:00:00.000Z',
      _status: 'published',
    } as unknown as Checklist,
    questGuides: Object.fromEntries(steps.map((_, n) => [n + 1, `guia-${n + 1}`])),
    achievementPages: {},
    mentions: {},
    stopQuests: Object.fromEntries(
      steps.flatMap((_, index) =>
        (index + 1) % 3 === 0
          ? [
              [
                index + 1,
                {
                  stages: [
                    {
                      id: `stage-${index + 1}`,
                      dofusId: index + 1,
                      name: `Etapa ${index + 1}`,
                      objectives: [0, 1, 2, 3].map((at) => objective(index + 1, at)),
                    },
                  ],
                },
              ],
            ]
          : [],
      ),
    ) as ChecklistData['stopQuests'],
    names: { npc: { 6309: 'Ganymed' }, item: { 1882: 'Pan de Incarnam' }, monster: {} },
    torreLevels: {},
    questGraph: Object.fromEntries(
      steps.map((_, index) => [
        index + 1,
        {
          dofusId: index + 1001,
          levelMin: 20,
          startCriterion: null,
          objectives: [1, 2, 3],
          prerequisites: [],
        },
      ]),
    ),
    checklists: [{ id: 6, name: 'Checklist de progresión', legacyId: 'progresion' }],
  }
}

const SITE = 'https://torrentearcano.com'
const view = (data: Omit<ChecklistData, 'siteUrl'>) => checklistView({ ...data, siteUrl: SITE })

describe('compactChecklistData: lo que guarda la caché de la página de una checklist', () => {
  it('cabe en la caché de datos de Next con una cuarta parte del límite libre, aunque entera no quepa', () => {
    const data = progression()

    // Entera no cabe: Next no la guardaría y seguiría sirviendo la versión vieja.
    expect(cacheEntrySize(data)).toBeGreaterThan(NEXT_DATA_CACHE_LIMIT)
    expect(cacheEntrySize(compactChecklistData(data))).toBeLessThan(BUDGET)
  })

  it('la página pinta lo mismo: pasos, misiones, Detente aquí, Necesitarás, jefes, PNJ, imágenes y la isla', () => {
    const data = progression()

    expect(view(compactChecklistData(data))).toEqual(view(data))
  })

  it('conserva lo que Torre corrigió y lo que ocultó, también la imagen que puso él', () => {
    const data = progression()
    const [first, second] = (data.checklist.steps ?? []) as unknown as ReturnType<typeof step>[]
    first.bosses[0].correction = {
      ...noCorrection,
      name: 'Jefe corregido',
      image: media(90001, 'jefe-de-torre'),
    } as never
    second.needs[0].item.correction = { ...noCorrection, hidden: true } as never

    const compacted = view(compactChecklistData(data))

    expect(compacted).toEqual(view(data))
    expect(compacted.steps[0].bosses[0]).toMatchObject({
      name: 'Jefe corregido',
      image: { src: '/api/media/file/jefe-de-torre-128x128.webp' },
    })
  })

  it('no guarda lo que la página no lee: la instantánea de la importación ni los campos de Media que no pinta', () => {
    const compacted = compactChecklistData(progression())
    const [first] = (compacted.checklist.steps ?? []) as unknown as ReturnType<typeof step>[]

    expect(compacted.checklist).not.toHaveProperty('importSnapshot')
    expect(first.banner).toEqual({
      id: 60001,
      alt: 'Imagen banner-1',
      url: '/api/media/file/banner-1.png',
      width: 800,
      height: 347,
      sizes: {
        'avif-480': { url: '/api/media/file/banner-1-800x347.avif', width: 800, height: 347 },
        'webp-480': { url: '/api/media/file/banner-1-800x347.webp', width: 800, height: 347 },
      },
    })
  })

  it('los iconos de los logros que citan los prerrequisitos guardan solo lo que pinta la tarjeta', () => {
    const data = {
      ...progression(),
      achievementIcons: { Primeriza: media(70001, 'logro-1', 48, 48) as never },
    }

    expect(compactChecklistData(data).achievementIcons).toEqual({
      Primeriza: {
        id: 70001,
        alt: 'Imagen logro-1',
        url: '/api/media/file/logro-1.png',
        width: 48,
        height: 48,
        sizes: {
          'avif-480': { url: '/api/media/file/logro-1-48x48.avif', width: 48, height: 48 },
          'webp-480': { url: '/api/media/file/logro-1-48x48.webp', width: 48, height: 48 },
        },
      },
    })
  })

  it('una checklist de almas pinta las mismas almas con sus imágenes', () => {
    const souls: SoulsReadData = {
      stages: [
        { objectives: [{ dofusId: 1, kind: 'bring', monsterId: 4001, text: 'Lleva 1 alma(s)' }] },
      ],
      monsters: {
        4001: {
          name: 'Jefe 1',
          image: media(30001, 'monster-1') as never,
          levels: [120],
          boss: true,
          archmonster: false,
          subAreaId: 975,
          correction: noCorrection,
        },
      },
      subareas: { 975: { name: 'Bosque', areaName: 'Amakna' } },
      dungeons: [{ name: 'Mazmorra', level: 120, bosses: [4001] }],
    }
    const data = { ...progression(), souls }
    const checklist = { ...data.checklist, kind: 'souls' } as Checklist
    const render = (read: SoulsReadData) => soulsView({ ...read, checklist, siteUrl: SITE })

    expect(render(compactChecklistData(data).souls!)).toEqual(render(souls))
  })
})
