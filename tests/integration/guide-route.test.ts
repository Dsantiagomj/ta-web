import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { findGuideBySlug } from '@/lib/guides/queries'
import { readGuideRoute } from '@/lib/guides/route-read'

import { startPayload, tinyPng } from './payload'

// La ruta de la misión, leída de lo guardado: los personajes y las subzonas de sus paradas.

const BASE = 995_000
const SLUG = 'prueba-de-la-ruta'

let payload: Payload

const richText = (text: string) => ({
  root: {
    type: 'root',
    direction: 'ltr' as const,
    format: '' as const,
    indent: 0,
    version: 1,
    children: [{ type: 'paragraph', version: 1, children: [{ type: 'text', version: 1, text }] }],
  },
})
const step = (text: string) => ({
  blockType: 'step' as const,
  body: [{ blockType: 'richText' as const, content: richText(text) }],
})

async function cleanUp() {
  await payload.delete({ collection: 'quest-guides', where: { slug: { equals: SLUG } } })
  for (const collection of ['quests', 'npcs', 'subareas'] as const) {
    await payload.delete({ collection, where: { dofusId: { greater_than: BASE } } })
  }
  await payload.delete({ collection: 'media', where: { gameAsset: { like: 'prueba-ruta' } } })
}

const read = async () => readGuideRoute(payload, (await findGuideBySlug(payload, SLUG))!)

beforeAll(async () => {
  payload = await startPayload()
  await cleanUp()
  const render = await payload.create({
    collection: 'media',
    data: { alt: 'Surivitna', gameAsset: 'prueba-ruta:1' },
    file: tinyPng(),
  })
  await payload.create({
    collection: 'npcs',
    data: { dofusId: BASE + 1, name: 'Surivitna', renderRight: render.id },
  })
  await payload.create({
    collection: 'npcs',
    data: { dofusId: BASE + 2, name: 'Oculto', correction: { hidden: true } },
  })
  // Ningún objetivo la trae: solo la nombra un paso.
  await payload.create({
    collection: 'npcs',
    data: { dofusId: BASE + 3, name: 'Nombrada de Prueba' },
  })
  // 104,-19 contiene «4,-19», pero no es esa posición.
  for (const [id, name, positions] of [
    [1, 'Astrub de prueba', '304,-319 305,-319'],
    [2, 'Pandala de prueba', '320,-327'],
    [3, 'Otra', '1304,-319'],
  ] as const) {
    await payload.create({
      collection: 'subareas',
      data: { dofusId: BASE + id, name, worldId: 1, positions },
    })
  }
  const quest = await payload.create({
    collection: 'quests',
    data: {
      dofusId: BASE + 1,
      name: 'Misión de la ruta',
      startPositions: [{ npcId: BASE + 3, x: 305, y: -319, subAreaId: BASE + 1 }],
      stages: [
        {
          dofusId: 1,
          objectives: [
            { kind: 'npc', dofusId: 1, npcId: BASE + 2, x: 304, y: -319, subAreaId: BASE + 1 },
            { kind: 'npc', dofusId: 2, npcId: BASE + 1, x: 320, y: -327, subAreaId: BASE + 2 },
          ],
        },
      ],
    },
  })
  await payload.create({
    collection: 'quest-guides',
    data: {
      title: 'Prueba de la ruta',
      slug: SLUG,
      quest: quest.id,
      body: [
        step('Ve a [304,-319].'),
        step('Habla en [320,-327].'),
        step('Habla con Nombrada de Prueba en [305,-319].'),
      ] as never,
      _status: 'published',
    },
  })
})

afterAll(async () => {
  await cleanUp()
  await payload.destroy()
})

describe('readGuideRoute', () => {
  it('cada parada con su subzona, su mundo y su personaje; el que Torre ocultó no sale', async () => {
    const stops = await read()
    expect(stops).toMatchObject([
      { step: 0, x: 304, y: -319, world: 1, place: 'Astrub de prueba' },
      { step: 1, x: 320, y: -327, world: 1, place: 'Pandala de prueba', npc: 'Surivitna' },
      { step: 2, x: 305, y: -319, place: 'Astrub de prueba', npc: 'Nombrada de Prueba' },
    ])
    expect(stops?.[0]).not.toHaveProperty('npc')
    expect(stops?.[1]?.image?.src).toBeTruthy()
  })

  it('una guía que no pasa por dos sitios no tiene ruta', async () => {
    const { docs } = await payload.find({
      collection: 'quest-guides',
      where: { slug: { equals: SLUG } },
    })
    await payload.update({
      collection: 'quest-guides',
      id: docs[0]!.id,
      data: { body: [step('Ve a [304,-319].')] as never },
    })
    expect(await read()).toBeNull()
  })

  it('un paso con varios sitios los da todos, y la misión dice dónde empieza', async () => {
    const { docs } = await payload.find({
      collection: 'quest-guides',
      where: { slug: { equals: SLUG } },
    })
    await payload.update({
      collection: 'quest-guides',
      id: docs[0]!.id,
      data: { body: [step('Empieza en [,]. Hay barcos en [304,-319] y en [320,-327].')] as never },
    })
    expect(await read()).toMatchObject([
      { step: 0, x: 305, y: -319, npc: 'Nombrada de Prueba', place: 'Astrub de prueba' },
      { step: 0, x: 304, y: -319, place: 'Astrub de prueba' },
      { step: 0, x: 320, y: -327, npc: 'Surivitna', place: 'Pandala de prueba' },
    ])
  })
})
