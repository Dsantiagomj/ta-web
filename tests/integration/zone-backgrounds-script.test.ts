import sharp from 'sharp'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { refreshSubAreas } from '@/lib/dofusdb/refresh-subareas'
import { fillMissingZoneBackgrounds, zoneBackgroundReport } from '@/lib/zones/backfill'
import { zoneRenderKey } from '@/lib/zones/background'
import type { ZoneSource } from '@/lib/zones/fill'

import { fixtureClient, releaseFixture } from '../fixtures/dofusdude/client'
import { startPayload, tinyPng } from './payload'

// `pnpm zones:backgrounds`: las subzonas de las guías y los logros publicados que aún no
// tienen fondo. En seco solo las lista; con apply las rellena; repetirlo no hace nada.
// DofusDB va simulado.

const BASE = 994_000
const GUIDED = BASE + 1 // subzona de una guía publicada
const ACHIEVED = BASE + 2 // subzona de la primera misión de un logro publicado
const DRAFT = BASE + 3 // solo la usa un borrador
const OWN = BASE + 4 // la guía que la usa lleva su propio fondo
const STOP = BASE + 5 // una parada de la ruta de esa misma guía, sin personaje

// La versión de dofusdude que descarga el script cuando nadie le da otra fuente.
const download = vi.hoisted(() => vi.fn())
vi.mock('@/lib/dofusdude/release', async (original) => ({
  ...(await original<typeof import('@/lib/dofusdude/release')>()),
  createDofusdudeClient: download,
}))

let payload: Payload
const renders: number[] = []

const source: ZoneSource = {
  maps: async (subArea) => [{ id: subArea * 10, outdoor: true, worldMap: 1, posX: 0, posY: 0 }],
  render: async (mapId) => {
    renders.push(mapId)
    return sharp({
      create: { width: 400, height: 200, channels: 3, background: { r: 30, g: 90, b: 140 } },
    })
      .jpeg()
      .toBuffer()
  },
}

async function cleanup() {
  await payload.delete({ collection: 'quest-guides', where: { slug: { like: 'fondos-script' } } })
  await payload.delete({
    collection: 'achievement-pages',
    where: { slug: { like: 'fondos-script' } },
  })
  await payload.delete({ collection: 'quests', where: { dofusId: { greater_than: BASE } } })
  await payload.update({
    collection: 'subareas',
    where: { dofusId: { greater_than: BASE } },
    data: { background: null, backgroundMapId: null },
  })
  await payload.delete({ collection: 'media', where: { alt: { like: 'fondos-script' } } })
  await payload.delete({
    collection: 'media',
    where: {
      gameAsset: { in: [GUIDED, ACHIEVED, DRAFT, OWN, STOP].map((id) => zoneRenderKey(id * 10)) },
    },
  })
}

const quest = (dofusId: number, subAreaId: number) =>
  payload.create({
    collection: 'quests',
    data: {
      dofusId,
      name: `Misión ${dofusId}`,
      startPositions: [{ npcId: 1, mapId: subAreaId * 10, subAreaId }],
    },
  })

const step = (text: string) => ({
  blockType: 'step',
  body: [
    {
      blockType: 'richText',
      content: {
        root: {
          type: 'root',
          direction: 'ltr',
          format: '',
          indent: 0,
          version: 1,
          children: [
            { type: 'paragraph', version: 1, children: [{ type: 'text', version: 1, text }] },
          ],
        },
      },
    },
  ],
})

beforeAll(async () => {
  payload = await startPayload()
  await refreshSubAreas(payload, {
    subAreas: [GUIDED, ACHIEVED, DRAFT, OWN, STOP].map((id) => ({
      id,
      name: { es: `Zona ${id}` },
      areaId: null,
      ...(id === STOP && { worldId: 1, positions: [{ x: 404, y: -419 }] }),
    })),
    areas: [],
  })
  await cleanup()

  const guided = await quest(BASE + 11, GUIDED)
  const achieved = await quest(BASE + 12, ACHIEVED)
  const drafted = await quest(BASE + 13, DRAFT)
  const owned = await quest(BASE + 14, OWN)
  const own = await payload.create({
    collection: 'media',
    data: { alt: 'fondos-script: fondo propio' },
    file: tinyPng(),
  })

  await payload.create({
    collection: 'quest-guides',
    data: {
      title: 'Guía publicada',
      slug: 'fondos-script-1',
      quest: guided.id,
      _status: 'published',
    },
  })
  await payload.create({
    collection: 'quest-guides',
    data: { title: 'Borrador', slug: 'fondos-script-2', quest: drafted.id, _status: 'draft' },
  })
  await payload.create({
    collection: 'quest-guides',
    data: {
      title: 'Con fondo propio',
      slug: 'fondos-script-3',
      quest: owned.id,
      background: own.id,
      body: ['Ve a [404,-419].', 'Vuelve a [405,-419].'].map(step) as never,
      _status: 'published',
    },
  })
  await payload.create({
    collection: 'achievement-pages',
    data: {
      name: 'Logro publicado',
      slug: 'fondos-script-4',
      state: 'published',
      quests: [{ quests: [achieved.id] }],
      _status: 'published',
    },
  })
})

afterAll(async () => {
  await cleanup()
  await payload.destroy()
})

const ours = (rows: { dofusId: number }[]) =>
  rows.filter((row) => row.dofusId > BASE).map((row) => row.dofusId)

describe('fillMissingZoneBackgrounds', () => {
  it('en seco lista las subzonas de lo publicado sin fondo y no trae nada', async () => {
    const result = await fillMissingZoneBackgrounds(payload, { apply: false, source })

    expect(ours(result.pending)).toEqual([GUIDED, ACHIEVED, STOP])
    expect(result.pending.find((row) => row.dofusId === GUIDED)?.pages).toEqual(['fondos-script-1'])
    expect(result.pending.find((row) => row.dofusId === STOP)?.pages).toEqual(['fondos-script-3'])
    expect(renders).toEqual([])
    expect(zoneBackgroundReport(result, false).at(-1)).toMatch(/--apply/)
  })

  it('con apply las rellena', async () => {
    const result = await fillMissingZoneBackgrounds(payload, { apply: true, source })

    expect(ours(result.filled)).toEqual([GUIDED, ACHIEVED, STOP])
    expect(result.failed).toEqual([])
    const { docs } = await payload.find({
      collection: 'subareas',
      where: { dofusId: { in: [GUIDED, ACHIEVED, DRAFT, OWN] } },
      sort: 'dofusId',
      depth: 0,
    })
    expect(docs.map((doc) => doc.backgroundMapId ?? null)).toEqual([
      GUIDED * 10,
      ACHIEVED * 10,
      null,
      null,
    ])
  })

  it('repetirlo no hace nada', async () => {
    const before = renders.length
    const result = await fillMissingZoneBackgrounds(payload, { apply: true, source })

    expect(ours(result.pending)).toEqual([])
    expect(ours(result.filled)).toEqual([])
    expect(renders.length).toBe(before)
  })

  it('el fallo de una subzona, o que no tenga mapas, no para las demás ni la cambia', async () => {
    const zones = { dofusId: { in: [GUIDED, ACHIEVED] } }
    const clear = () =>
      payload.update({
        collection: 'subareas',
        where: zones,
        data: { background: null, backgroundMapId: null },
      })
    const backgrounds = async () =>
      (
        await payload.find({ collection: 'subareas', where: zones, sort: 'dofusId', depth: 0 })
      ).docs.map((doc) => doc.backgroundMapId ?? null)

    await clear()
    const broken = await fillMissingZoneBackgrounds(payload, {
      apply: true,
      source: {
        ...source,
        maps: async (subArea) => {
          if (subArea === GUIDED) throw new Error('DofusDB respondió 503')
          return source.maps(subArea)
        },
      },
    })
    expect(broken.failed).toEqual([
      expect.objectContaining({ dofusId: GUIDED, reason: 'DofusDB respondió 503' }),
    ])
    expect(ours(broken.filled)).toEqual([ACHIEVED])
    expect(await backgrounds()).toEqual([null, ACHIEVED * 10])

    await clear()
    const empty = await fillMissingZoneBackgrounds(payload, {
      apply: true,
      source: { ...source, maps: async (id) => (id === GUIDED ? [] : source.maps(id)) },
    })
    expect(empty.failed).toEqual([
      expect.objectContaining({
        dofusId: GUIDED,
        reason: 'el juego no tiene mapas de esta subzona',
      }),
    ])
    expect(await backgrounds()).toEqual([null, ACHIEVED * 10])
    const report = zoneBackgroundReport(empty, true)
    expect(report).toContain(
      `Sin fondo: Zona ${GUIDED} [${GUIDED}]: el juego no tiene mapas de esta subzona`,
    )
    expect(report.at(-1)).toBe('1 fondos traídos, 1 fallidos.')
  })

  it('descarga la tabla de mapas una sola vez para todas las subzonas', async () => {
    await payload.update({
      collection: 'subareas',
      where: { dofusId: { in: [GUIDED, ACHIEVED] } },
      data: { background: null, backgroundMapId: null },
    })
    const release = releaseFixture()
    const [map] = release.maps_information
    release.maps_information = [GUIDED, ACHIEVED].map((subAreaId) => ({
      ...map!,
      id: subAreaId * 10,
      subAreaId,
    }))
    const file = vi.fn(fixtureClient(release).file)
    download.mockImplementation(() => ({ ...fixtureClient(release), file }))

    // Los renders de esos mapas ya están en Media: no hay nada más que descargar.
    const result = await fillMissingZoneBackgrounds(payload, { apply: true })

    expect(ours(result.filled)).toEqual([GUIDED, ACHIEVED])
    expect(file).toHaveBeenCalledTimes(1)
  })
})
