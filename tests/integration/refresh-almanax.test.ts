import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { gameImageTargets } from '@/lib/dofusdb/game-images'
import { refreshAlmanax } from '@/lib/dofusdb/refresh-almanax'
import type { AlmanaxDayData } from '@/lib/dofusdude/almanax'
import type { Item } from '@/payload-types'

import { startPayload } from './payload'

// El refresco del Almanax: guarda cada día por su fecha, con su ofrenda enlazada al objeto,
// solo si cambia, y nunca borra los que ya pasaron.

const ITEM_IDS = [997_001, 997_002]
const day = (date: string, over: Partial<AlmanaxDayData> = {}): AlmanaxDayData => ({
  date,
  itemDofusId: ITEM_IDS[0]!,
  quantity: 3,
  kamas: 1517,
  bonusType: 'Botín',
  bonus: 'Más botín en Bonta.',
  ...over,
})
const DAYS = [day('2027-01-08'), day('2027-01-09', { itemDofusId: ITEM_IDS[1]!, quantity: 1 })]

let payload: Payload
let items: Item[]

const read = async (date: string) =>
  (
    await payload.find({
      collection: 'almanax-days',
      where: { date: { equals: date } },
      depth: 0,
      overrideAccess: false,
    })
  ).docs[0]

async function cleanUp() {
  await payload.delete({ collection: 'almanax-days', where: { id: { exists: true } } })
  await payload.delete({ collection: 'items', where: { dofusId: { in: ITEM_IDS } } })
}

beforeAll(async () => {
  payload = await startPayload()
  await cleanUp()
  items = await Promise.all(
    ITEM_IDS.map((dofusId) =>
      payload.create({ collection: 'items', data: { dofusId, name: `Objeto ${dofusId}` } }),
    ),
  )
})

afterAll(async () => {
  await cleanUp()
  await payload.destroy()
})

describe('refreshAlmanax', () => {
  it('crea cada día con su ofrenda enlazada, y cualquiera lo lee', async () => {
    const { counts, missingItems } = await refreshAlmanax(payload, DAYS)

    expect(counts).toEqual({ created: 2, updated: 0, unchanged: 0, failed: 0 })
    expect(missingItems).toBe(0)
    expect(await read('2027-01-08')).toMatchObject({
      item: items[0]!.id,
      quantity: 3,
      kamas: 1517,
      bonusType: 'Botín',
      bonus: 'Más botín en Bonta.',
    })
  })

  it('repetirlo con los mismos datos no escribe nada', async () => {
    const before = await read('2027-01-08')

    const { counts } = await refreshAlmanax(payload, DAYS)

    expect(counts).toEqual({ created: 0, updated: 0, unchanged: 2, failed: 0 })
    expect((await read('2027-01-08'))?.updatedAt).toBe(before?.updatedAt)
  })

  it('cambia solo el día que cambió y no borra el que deja de venir', async () => {
    const { counts } = await refreshAlmanax(payload, [day('2027-01-09', { bonus: 'Otro bonus.' })])

    expect(counts).toEqual({ created: 0, updated: 1, unchanged: 0, failed: 0 })
    expect(await read('2027-01-09')).toMatchObject({ bonus: 'Otro bonus.', item: items[0]!.id })
    expect(await read('2027-01-08')).toBeDefined()
  })

  it('un día cuyo objeto no está en el catálogo se omite y se cuenta', async () => {
    const { counts, missingItems } = await refreshAlmanax(payload, [
      day('2027-01-10', { itemDofusId: 997_999 }),
    ])

    expect(missingItems).toBe(1)
    expect(counts.created).toBe(0)
    expect(await read('2027-01-10')).toBeUndefined()
  })

  it('las ofrendas entran en los iconos que trae el refresco', async () => {
    const targets = await gameImageTargets(payload)

    expect(targets.items).toContain(items[0]!.id)
  })

  it('nadie lo escribe por la API', async () => {
    await expect(
      payload.create({
        collection: 'almanax-days',
        data: { ...day('2027-02-01'), item: items[0]!.id },
        overrideAccess: false,
      }),
    ).rejects.toThrow()
  })
})
