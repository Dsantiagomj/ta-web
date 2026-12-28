import type { Payload } from 'payload'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { itemIcons } from '@/lib/dofusdude/images'
import { gameItems } from '@/lib/game-data/game-items'

import { startPayload, tinyPng } from './payload'

// Los objetos que nombran las checklists, buscados en el catálogo que guarda el refresco. El que
// aún no tiene icono lo recibe, una vez.

let payload: Payload
const PNG = tinyPng().data

const ITEMS = [
  { dofusId: 918043, name: 'Dofus abisal', typeId: 23, iconId: 923023 },
  { dofusId: 917298, name: 'Piel de rojiva', typeId: 15, iconId: 959042 },
  // El mismo objeto dos veces (mismo nombre y tipo): vale el de ID más bajo.
  { dofusId: 918202, name: 'Llave doble', typeId: 84 },
  { dofusId: 918201, name: 'Llave doble', typeId: 84 },
  // Dos objetos distintos que se escriben casi igual: no se adivina, salvo por el nombre exacto.
  { dofusId: 918203, name: 'Capa doble', typeId: 17 },
  { dofusId: 918204, name: 'Capa Doble', typeId: 16 },
  { dofusId: 918205, name: 'Túnica de prueba', typeId: 16 },
  { dofusId: 916834, name: 'Bananaranja', typeId: 41 },
  { dofusId: 918301, name: 'Florx', typeId: 41 },
  { dofusId: 918302, name: 'Florxe', typeId: 41 },
]
const ids = new Map<number, number>()

const fetched: string[] = []
const fetchImages = itemIcons(async (url) => {
  fetched.push(url)
  return PNG
})

async function cleanUp() {
  await payload.delete({
    collection: 'items',
    where: { dofusId: { in: ITEMS.map((item) => item.dofusId) } },
  })
  await payload.delete({
    collection: 'media',
    where: { gameAsset: { like: 'dofusdude-item-image:9' } },
  })
}

beforeAll(async () => {
  payload = await startPayload()
})

beforeEach(async () => {
  await cleanUp()
  fetched.length = 0
  for (const data of ITEMS) {
    ids.set(data.dofusId, (await payload.create({ collection: 'items', data })).id)
  }
})

afterAll(cleanUp)

const image = async (dofusId: number) =>
  (await payload.findByID({ collection: 'items', id: ids.get(dofusId)!, depth: 0 })).image

describe('gameItems', () => {
  it('da el objeto por su ID del juego y le trae el icono que le falta, una vez', async () => {
    const items = gameItems(payload, { fetchImages })
    expect(await items.ensureItem(918043)).toBe(ids.get(918043))
    expect(await image(918043)).toEqual(expect.any(Number))
    expect(fetched).toEqual(['https://api.dofusdu.de/dofus3/v1/img/item/923023-128.png'])

    expect(await items.ensureItem(918043)).toBe(ids.get(918043))
    expect(await gameItems(payload, { fetchImages }).ensureItem(918043)).toBe(ids.get(918043))
    expect(fetched).toHaveLength(1)
  })

  it('un ID que el juego no tiene no es un objeto', async () => {
    expect(await gameItems(payload, { fetchImages }).ensureItem(999999)).toBeNull()
  })

  it('en seco lo encuentra igual, pero no escribe', async () => {
    const items = gameItems(payload, { fetchImages, dryRun: true })
    expect(await items.ensureItem(918043)).toBe(ids.get(918043))
    expect(await items.findItem('Piel de rojiva')).toBe(ids.get(917298))
    expect(await image(918043)).toBeFalsy()
    expect(fetched).toEqual([])
  })

  it('si el icono no llega, el objeto vale igual', async () => {
    const log: string[] = []
    const items = gameItems(payload, {
      fetchImages: async () => {
        throw new Error('sin red')
      },
      log: (line) => log.push(line),
    })
    expect(await items.ensureItem(918043)).toBe(ids.get(918043))
    expect(await image(918043)).toBeFalsy()
    expect(log.filter((line) => line.startsWith('Icono del objeto añadido'))).toEqual([])
  })

  it('lo encuentra por su nombre, sin mirar mayúsculas ni tildes, con su icono', async () => {
    const items = gameItems(payload, { fetchImages })
    // Torre escribe «Piel de Rojiva».
    expect(await items.findItem('Piel de Rojiva')).toBe(ids.get(917298))
    expect(await image(917298)).toEqual(expect.any(Number))
    expect(await items.findItem('Tunica de prueba')).toBe(ids.get(918205))
    expect(await items.findItem('Un par de combates por allí y por allá')).toBeNull()
    expect(await items.findItem('…')).toBeNull()
  })

  it('repetidos: el de ID más bajo si son el mismo objeto; si no, nada', async () => {
    const log: string[] = []
    const items = gameItems(payload, { fetchImages, log: (line) => log.push(line) })
    expect(await items.findItem('Llave doble')).toBe(ids.get(918201))
    expect(await items.findItem('Llaves dobles')).toBe(ids.get(918201))
    expect(await items.findItem('capa doble')).toBeNull()
    expect(log).toEqual(['Varios objetos distintos casan con «capa doble»: no se adivina'])
    // Escrito igual que uno de los dos, es ese.
    expect(await items.findItem('Capa Doble')).toBe(ids.get(918204))
  })

  it('un nombre en plural que no casa se prueba en singular', async () => {
    const items = gameItems(payload, { fetchImages })
    expect(await items.findItem('Bananaranjas')).toBe(ids.get(916834))
    // «Florxes»: «Florx» y «Florxe» son dos objetos.
    expect(await items.findItem('Florxes')).toBeNull()
  })
})
