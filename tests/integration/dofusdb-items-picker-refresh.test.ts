import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { DofusDbClient } from '@/lib/dofusdb/client'
import type { FetchGameImages } from '@/lib/dofusdb/game-images'
import { importPickedItem } from '@/lib/dofusdb/item-picker'
import { refreshGameData } from '@/lib/dofusdb/refresh-game-data'
import type { QuestData, RawItem, RawQuest } from '@/lib/dofusdb/types'

import items from '../fixtures/dofusdb/items.json'
import mapPositions from '../fixtures/dofusdb/map-positions.json'
import monsters from '../fixtures/dofusdb/monsters.json'
import npcs from '../fixtures/dofusdb/npcs.json'
import questsWithSteps from '../fixtures/dofusdb/quests-steps.json'

import { createPanelUser, startPayload, tinyPng } from './payload'

// Un objeto que Torre trajo desde el selector del panel no sale en los datos que baja el
// refresco de DofusDB (solo trae lo que piden las misiones). El refresco nunca lo borra ni le
// quita el icono ni la corrección de Torre; si DofusDB lo trae un día, solo pone sus valores.

const PICKED: RawItem = {
  id: 962001,
  name: { es: 'Fibra del selector' },
  level: 33,
  typeId: 15,
  iconId: 962501,
}
const QUEST_IDS = (questsWithSteps as RawQuest[]).map((quest) => quest.id)
const PNG = tinyPng().data
const fetchImages: FetchGameImages = async (_kind, ids) => new Map(ids.map((id) => [id, PNG]))
const fetchRender = async () => PNG

const client: DofusDbClient = {
  fetchAll: async () => [],
  fetchByIds: async <T>(_: string, ids: number[]) =>
    [PICKED].filter((row) => ids.includes(row.id)) as T[],
  fetchWhere: async () => [],
}

function stepData(extraItems: RawItem[] = []): QuestData {
  return structuredClone({
    quests: questsWithSteps as RawQuest[],
    npcs,
    mapPositions,
    items: [...items, ...extraItems],
    monsters,
  }) as QuestData
}

let payload: Payload

async function cleanUp() {
  await payload.delete({ collection: 'quests', where: { dofusId: { in: QUEST_IDS } } })
  await payload.delete({ collection: 'items', where: { dofusId: { equals: PICKED.id } } })
  await payload.delete({
    collection: 'media',
    where: { gameAsset: { like: 'dofusdude-item-image:962' } },
  })
}

beforeAll(async () => {
  payload = await startPayload()
  await cleanUp()
})

afterAll(async () => {
  await cleanUp()
  await payload.destroy()
})

const picked = () =>
  payload.find({
    collection: 'items',
    where: { dofusId: { equals: PICKED.id } },
    depth: 1,
    limit: 2,
    overrideAccess: true,
  })

describe('el refresco de DofusDB y los objetos del selector', () => {
  it('no borra ni cambia un objeto que no baja, ni le quita el icono', async () => {
    const imported = await importPickedItem(payload, PICKED.id, { client, fetchImages })
    const before = (await picked()).docs[0]!
    expect(before.image).toBeTruthy()

    await refreshGameData(payload, { fetchData: async () => stepData(), fetchImages, fetchRender })
    await refreshGameData(payload, { fetchData: async () => stepData(), fetchImages, fetchRender })

    const { docs } = await picked()
    expect(docs).toHaveLength(1)
    expect(docs[0]).toMatchObject({
      id: imported!.id,
      name: 'Fibra del selector',
      level: 33,
      iconId: 962501,
    })
    expect(docs[0]!.image).toEqual(before.image)
  })

  it('si DofusDB lo trae, solo pone sus valores: el icono y la corrección de Torre se quedan', async () => {
    const item = (await picked()).docs[0]!
    await payload.update({
      collection: 'items',
      id: item.id,
      data: { correction: { name: 'Fibra de Torre', level: 9 } },
      depth: 0,
      overrideAccess: false,
      user: await createPanelUser(payload, 'editor'),
    })

    const renamed: RawItem = { ...PICKED, name: { es: 'Fibra del selector (nueva)' }, level: 34 }
    await refreshGameData(payload, {
      fetchData: async () => stepData([renamed]),
      fetchImages,
      fetchRender,
    })

    const { docs } = await picked()
    expect(docs).toHaveLength(1)
    expect(docs[0]).toMatchObject({
      id: item.id,
      name: 'Fibra del selector (nueva)',
      level: 34,
      correction: { name: 'Fibra de Torre', level: 9 },
    })
    expect(docs[0]!.image).toEqual(item.image)
  })
})
