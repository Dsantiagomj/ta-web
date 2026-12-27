import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { gameItemPickEndpoint, gameItemSearchEndpoint } from '@/endpoints/game-items'
import { itemIcons } from '@/lib/dofusdude/images'
import { ITEM_SEARCH_LIMIT, pickItem, searchItemsForPicker } from '@/lib/game-data/item-picker'

import { createPanelUser, startPayload, tinyPng } from './payload'

// El selector de objetos del panel: busca en el catálogo que guarda el refresco y, al elegir uno,
// trae su icono si no lo tenía.

let payload: Payload
const ITEMS = [
  { dofusId: 961001, name: 'Fibrax', level: 40, typeName: 'Piel', iconId: 961501 },
  { dofusId: 961002, name: 'Fibrax azul de prueba', level: 12, iconId: 961502 },
  { dofusId: 961003, name: 'Cola de fibráx' },
  { dofusId: 961004, name: 'Superfibrax azul' },
  { dofusId: 961005, name: 'Azul sin más' },
  ...Array.from({ length: ITEM_SEARCH_LIMIT + 1 }, (_, index) => ({
    dofusId: 961100 + index,
    name: `Repetidox ${String(index).padStart(2, '0')}`,
  })),
]
const ids = new Map<number, number>()

const downloaded: string[] = []
const fetchImages = itemIcons(async (url) => {
  downloaded.push(url)
  return tinyPng().data
})

async function cleanUp() {
  await payload.delete({
    collection: 'items',
    where: { dofusId: { in: ITEMS.map((item) => item.dofusId) } },
  })
  await payload.delete({
    collection: 'media',
    where: { gameAsset: { like: 'dofusdude-item-image:961' } },
  })
}

beforeAll(async () => {
  payload = await startPayload()
  await cleanUp()
  for (const data of ITEMS) {
    ids.set(data.dofusId, (await payload.create({ collection: 'items', data })).id)
  }
})

afterAll(cleanUp)

const names = async (query: string) =>
  (await searchItemsForPicker(payload, query)).items.map((item) => item.name)

describe('buscar objetos en el selector', () => {
  it('sin mirar mayúsculas ni tildes: el exacto, los que empiezan así y el resto', async () => {
    const expected = ['Fibrax', 'Fibrax azul de prueba', 'Cola de fibráx', 'Superfibrax azul']
    expect(await names('FIBRÁX')).toEqual(expected)
    expect(await names(' fibrax… ')).toEqual(expected)
  })

  it('pide todas las palabras, en cualquier orden', async () => {
    expect(await names('azul fibrax')).toEqual(['Fibrax azul de prueba', 'Superfibrax azul'])
    expect(await names('fibrax que no existe')).toEqual([])
  })

  it('dice el nivel, qué es y su icono: el de dofusdude hasta que está en Media', async () => {
    const [fibrax, , cola] = (await searchItemsForPicker(payload, 'fibrax')).items
    expect(fibrax).toEqual({
      id: ids.get(961001),
      name: 'Fibrax',
      level: 40,
      type: 'Piel',
      iconUrl: 'https://api.dofusdu.de/dofus3/v1/img/item/961501-128.png',
    })
    expect(cola).toEqual({
      id: ids.get(961003),
      name: 'Cola de fibráx',
      level: null,
      type: null,
      iconUrl: null,
    })
  })

  it('con más de los que caben lo dice; con pocas letras no busca', async () => {
    const { items, more } = await searchItemsForPicker(payload, 'repetidox')
    expect(items).toHaveLength(ITEM_SEARCH_LIMIT)
    expect(more).toBe(true)
    expect((await searchItemsForPicker(payload, 'fibrax')).more).toBe(false)
    for (const query of ['', 'fi', ' f i ', '%%%', '___']) {
      expect(await searchItemsForPicker(payload, query)).toEqual({ items: [], more: false })
    }
  })
})

describe('elegir un objeto', () => {
  it('le pone su icono, una vez, y la búsqueda ya lo sirve de Media', async () => {
    const id = ids.get(961001)!
    expect(await pickItem(payload, id, { fetchImages })).toEqual({ id, name: 'Fibrax' })
    expect(await pickItem(payload, id, { fetchImages })).toEqual({ id, name: 'Fibrax' })
    expect(downloaded).toEqual(['https://api.dofusdu.de/dofus3/v1/img/item/961501-128.png'])
    const [fibrax] = (await searchItemsForPicker(payload, 'fibrax')).items
    expect(fibrax!.iconUrl).toContain('item-961501')
    expect(fibrax!.iconUrl).not.toContain('dofusdu.de')
  })

  it('dos clics a la vez dejan un solo archivo', async () => {
    const id = ids.get(961002)!
    await Promise.all([1, 2].map(() => pickItem(payload, id, { fetchImages })))
    const { totalDocs } = await payload.count({
      collection: 'media',
      where: { gameAsset: { equals: 'dofusdude-item-image:961502' } },
    })
    expect(totalDocs).toBe(1)
    expect((await payload.findByID({ collection: 'items', id, depth: 0 })).image).toBeTruthy()
  })

  it('uno que ya no está es null', async () => {
    expect(await pickItem(payload, 2_000_000_000, { fetchImages })).toBeNull()
  })
})

describe('los endpoints del selector', () => {
  const request = (user: unknown, { q, body }: { q?: string; body?: unknown }) =>
    ({
      user,
      payload,
      searchParams: new URLSearchParams(q === undefined ? '' : { q }),
      json: async () => body,
    }) as never

  it('responden a una cuenta del panel y a nadie más', async () => {
    const search = (user: unknown) => gameItemSearchEndpoint.handler(request(user, { q: 'fibrax' }))
    const pick = (user: unknown) =>
      // Sin icono en el juego: no hay nada que descargar.
      gameItemPickEndpoint.handler(request(user, { body: { id: ids.get(961003) } }))
    expect((await search(null)).status).toBe(401)
    expect((await pick(null)).status).toBe(401)

    const editor = await createPanelUser(payload, 'editor')
    expect((await (await search(editor)).json()).items).toHaveLength(4)
    expect(await (await pick(editor)).json()).toEqual({
      id: ids.get(961003),
      name: 'Cola de fibráx',
    })
  })
})
