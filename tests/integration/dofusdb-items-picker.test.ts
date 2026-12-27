import type { Payload, Where } from 'payload'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { dofusDbItemImportEndpoint, dofusDbItemSearchEndpoint } from '@/endpoints/dofusdb-items'
import type { DofusDbClient } from '@/lib/dofusdb/client'
import { importPickedItem, searchItemsForPicker } from '@/lib/dofusdb/item-picker'
import type { RawItem } from '@/lib/dofusdb/types'
import { itemIcons } from '@/lib/dofusdude/images'

import { startPayload, tinyPng } from './payload'

// El selector de objetos del panel: Torre busca en DofusDB cualquier objeto y, al elegirlo, se
// guarda en la base con su icono. Uno que ya está se reutiliza; nunca se duplica.

let payload: Payload
const PNG = tinyPng().data

const RAW: RawItem[] = [
  {
    id: 961001,
    name: { es: 'Fibra de prueba' },
    level: 40,
    typeId: 59,
    iconId: 961501,
    type: { superTypeId: 9, name: { es: 'Piel' } },
  },
  { id: 961002, name: { es: 'Fibra azul de prueba' }, level: 12, typeId: 15, iconId: 961502 },
  { id: 961003, name: { es: 'Fibra sin icono' }, level: 1, typeId: 15, iconId: null },
  { id: 961004, name: { es: 'Fibra ya guardada' }, level: 7, typeId: 15, iconId: 961504 },
]
const RAW_IDS = RAW.map((row) => row.id)

/** Un DofusDB falso: sirve RAW por ID y por nombre, y apunta lo que le piden. */
function fakeClient() {
  const asked: string[] = []
  const client: DofusDbClient = {
    fetchAll: async () => {
      throw new Error('no se recorre ninguna colección')
    },
    fetchByIds: async <T>(_: string, ids: number[]) => {
      asked.push(`ids ${ids.join(',')}`)
      return RAW.filter((row) => ids.includes(row.id)) as T[]
    },
    fetchWhere: async <T>(_: string, query: Record<string, string | number>) => {
      asked.push(JSON.stringify(query))
      const pattern = new RegExp(String(query['name.es[$regex]']), 'i')
      return RAW.filter((row) => pattern.test(row.name?.es ?? '')) as T[]
    },
  }
  return { client, asked }
}

const downloaded: string[] = []
const fetchImages = itemIcons(async (url) => {
  downloaded.push(url)
  return PNG
})

const count = async (collection: 'items' | 'media', where: Where) =>
  (await payload.count({ collection, where, overrideAccess: true })).totalDocs

async function cleanUp() {
  await payload.delete({ collection: 'items', where: { dofusId: { in: RAW_IDS } } })
  await payload.delete({
    collection: 'media',
    where: { gameAsset: { like: 'dofusdude-item-image:961' } },
  })
}

beforeAll(async () => {
  payload = await startPayload()
  await cleanUp()
})

afterEach(async () => {
  downloaded.length = 0
  await cleanUp()
})

afterAll(async () => {
  await cleanUp()
})

describe('traer un objeto de DofusDB desde el panel', () => {
  it('lo guarda con sus datos y su icono en Media', async () => {
    const { client } = fakeClient()
    const imported = await importPickedItem(payload, 961001, { client, fetchImages })
    expect(imported).toMatchObject({ dofusId: 961001, name: 'Fibra de prueba' })

    const doc = await payload.findByID({
      collection: 'items',
      id: imported!.id,
      depth: 1,
      overrideAccess: true,
    })
    expect(doc).toMatchObject({
      dofusId: 961001,
      name: 'Fibra de prueba',
      level: 40,
      typeId: 59,
      superTypeId: 9,
      iconId: 961501,
    })
    expect(typeof doc.image === 'object' && doc.image?.gameAsset).toBe(
      'dofusdude-item-image:961501',
    )
    expect(downloaded).toEqual(['https://api.dofusdu.de/dofus3/v1/img/item/961501-128.png'])
  })

  it('un objeto sin icono se guarda sin descargar nada', async () => {
    const { client } = fakeClient()
    const imported = await importPickedItem(payload, 961003, { client, fetchImages })
    const doc = await payload.findByID({ collection: 'items', id: imported!.id, depth: 0 })
    expect(doc.image ?? null).toBeNull()
    expect(downloaded).toEqual([])
  })

  it('el que ya estaba se reutiliza: ni otro objeto, ni otro archivo, ni otra pregunta a DofusDB', async () => {
    const first = fakeClient()
    const one = await importPickedItem(payload, 961001, { client: first.client, fetchImages })
    const second = fakeClient()
    const two = await importPickedItem(payload, 961001, { client: second.client, fetchImages })

    expect(two?.id).toBe(one?.id)
    expect(second.asked).toEqual([])
    expect(await count('items', { dofusId: { equals: 961001 } })).toBe(1)
    expect(await count('media', { gameAsset: { equals: 'dofusdude-item-image:961501' } })).toBe(1)
    expect(downloaded).toHaveLength(1)
  })

  it('el que ya estaba sin icono, como los de las misiones, lo recibe sin duplicarse', async () => {
    const stored = await payload.create({
      collection: 'items',
      data: { dofusId: 961004, name: 'Fibra ya guardada', level: 7, iconId: 961504 },
    })
    const { client, asked } = fakeClient()
    const imported = await importPickedItem(payload, 961004, { client, fetchImages })

    expect(imported?.id).toBe(stored.id)
    expect(asked).toEqual([])
    expect(await count('items', { dofusId: { equals: 961004 } })).toBe(1)
    const doc = await payload.findByID({ collection: 'items', id: stored.id, depth: 1 })
    expect(typeof doc.image === 'object' && doc.image?.gameAsset).toBe(
      'dofusdude-item-image:961504',
    )
  })

  it('un objeto que DofusDB no conoce no crea nada', async () => {
    const { client } = fakeClient()
    expect(await importPickedItem(payload, 961999, { client, fetchImages })).toBeNull()
    expect(await count('items', { dofusId: { equals: 961999 } })).toBe(0)
  })

  it('dos clics a la vez sobre el mismo objeto dejan uno solo, con su icono', async () => {
    const [one, two] = await Promise.all([
      importPickedItem(payload, 961002, { client: fakeClient().client, fetchImages }),
      importPickedItem(payload, 961002, { client: fakeClient().client, fetchImages }),
    ])
    expect(one?.id).toBe(two?.id)
    expect(await count('items', { dofusId: { equals: 961002 } })).toBe(1)
    expect(await count('media', { gameAsset: { equals: 'dofusdude-item-image:961502' } })).toBe(1)
    const doc = await payload.findByID({ collection: 'items', id: one!.id, depth: 0 })
    expect(doc.image).toBeTruthy()
  })
})

describe('buscar objetos en el selector', () => {
  it('dice cuáles ya están en la base y cómo se ve cada uno', async () => {
    const { client } = fakeClient()
    const kept = await importPickedItem(payload, 961001, { client, fetchImages })
    const { items: found, more } = await searchItemsForPicker(payload, client, 'fibra')
    expect(more).toBe(false)

    expect(found.map((item) => item.dofusId).sort()).toEqual(RAW_IDS.slice().sort())
    const byId = new Map(found.map((item) => [item.dofusId, item]))
    expect(byId.get(961001)).toMatchObject({ id: kept?.id, type: 'Piel', level: 40 })
    // El que ya tiene icono en Media lo sirve de ahí: la web no depende de DofusDB.
    expect(byId.get(961001)?.iconUrl).toContain('item-961501')
    expect(byId.get(961001)?.iconUrl).not.toContain('dofusdb.fr')
    // El que no está, todavía se enseña con el PNG de DofusDB, solo para el panel.
    expect(byId.get(961002)).toMatchObject({
      id: null,
      iconUrl: 'https://api.dofusdu.de/dofus3/v1/img/item/961502-128.png',
    })
    expect(byId.get(961003)).toMatchObject({ id: null, iconUrl: null })
  })

  it('sin letras suficientes no pregunta a DofusDB', async () => {
    const { client, asked } = fakeClient()
    expect(await searchItemsForPicker(payload, client, 'fi')).toEqual({ items: [], more: false })
    expect(asked).toEqual([])
  })
})

describe('los endpoints del selector', () => {
  const request = (user: unknown, parts: { q?: string; body?: unknown } = {}) =>
    ({
      user,
      payload,
      searchParams: new URLSearchParams(parts.q === undefined ? '' : { q: parts.q }),
      json: async () => parts.body,
    }) as never

  it('un visitante sin sesión no busca ni importa, y DofusDB ni se entera', async () => {
    const network = vi.spyOn(globalThis, 'fetch')
    try {
      const search = await dofusDbItemSearchEndpoint.handler(request(null, { q: 'fibra' }))
      const imported = await dofusDbItemImportEndpoint.handler(
        request(null, { body: { dofusId: 961001 } }),
      )
      expect(search.status).toBe(401)
      expect(imported.status).toBe(401)
      expect(network).not.toHaveBeenCalled()
      expect(await count('items', { dofusId: { equals: 961001 } })).toBe(0)
    } finally {
      network.mockRestore()
    }
  })
})
