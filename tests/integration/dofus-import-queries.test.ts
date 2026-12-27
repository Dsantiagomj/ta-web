import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { buildReadingData } from '@/lib/dofus-import/queries'

import { startPayload } from './payload'

// El catálogo con el que se leen las capturas de Dofus, armado con lo que ya hay en la base.

const QUESTS = [941001, 941002, 941003, 941004]
const ACHIEVEMENTS = [941101, 941102, 941103]
const CATEGORIES = [941201, 941202]

let payload: Payload
/** La categoría «Misiones» del juego, si la creó esta prueba. */
let ownRoot: number | null = null

async function cleanUp() {
  await payload.delete({ collection: 'achievements', where: { dofusId: { in: ACHIEVEMENTS } } })
  await payload.delete({ collection: 'quests', where: { dofusId: { in: QUESTS } } })
  await payload.delete({
    collection: 'achievement-categories',
    where: { dofusId: { in: CATEGORIES } },
  })
  if (ownRoot) await payload.delete({ collection: 'achievement-categories', id: ownRoot })
  ownRoot = null
}

beforeAll(async () => {
  payload = await startPayload()
  await cleanUp()
  const { docs } = await payload.find({
    collection: 'achievement-categories',
    where: { dofusId: { equals: 8 } },
  })
  const category = async (dofusId: number, name: string, parent?: number) =>
    (
      await payload.create({
        collection: 'achievement-categories',
        data: { dofusId, name, parent },
      })
    ).id
  const root = docs[0]?.id ?? (ownRoot = await category(8, 'Misiones'))
  const inQuests = await category(941201, 'Astrub de prueba', root)
  const elsewhere = await category(941202, 'Mazmorras de prueba')

  const quest = async (dofusId: number, name: string, extra: object = {}) =>
    (await payload.create({ collection: 'quests', data: { dofusId, name, ...extra } })).id
  const q1 = await quest(941001, 'El principio', { categoryId: 3, levelMin: 10 })
  const q2 = await quest(941002, 'El final', {
    categoryId: 3,
    levelMin: 20,
    prerequisites: [q1],
    correction: { name: 'El final, dice Torre' },
  })
  const q3 = await quest(941003, 'Misión de clase A')
  const q4 = await quest(941004, 'Misión de clase B')

  const achievement = (
    dofusId: number,
    name: string,
    categoryId: number,
    rows: number[][],
    metas: number[] = [],
  ) =>
    payload.create({
      collection: 'achievements',
      data: {
        dofusId,
        name,
        category: categoryId,
        quests: rows.map((quests) => ({ quests })),
        countsFor: metas.map((id) => ({ dofusId: id, name: 'Meta' })),
      },
    })
  await achievement(941101, 'Primeros pasos', inQuests, [[q1], [q2], [q3, q4]], [941102])
  await achievement(941102, 'Todos los pasos', inQuests, [])
  await achievement(941103, 'Una mazmorra', elsewhere, [[q1]])
})

afterAll(async () => {
  await cleanUp()
  await payload.destroy()
})

describe('buildReadingData', () => {
  it('da las misiones con el nombre del juego, su grupo, su nivel y lo que piden antes', async () => {
    const { quests } = await buildReadingData(payload)
    expect(quests.filter(([id]) => QUESTS.includes(id))).toEqual([
      [941001, 'El principio', 3, 10, []],
      [941002, 'El final', 3, 20, [941001]],
      [941003, 'Misión de clase A', 0, null, []],
      [941004, 'Misión de clase B', 0, null, []],
    ])
  })

  it('da los logros de misiones con sus misiones sin alternativa y los logros que piden', async () => {
    const { achievements, achievementCategories } = await buildReadingData(payload)
    expect(achievements.filter(([id]) => ACHIEVEMENTS.includes(id))).toEqual([
      [941101, 'Primeros pasos', 941201, [941001, 941002], []],
      [941102, 'Todos los pasos', 941201, [], [941101]],
    ])
    expect(achievementCategories[941201]).toBe('Astrub de prueba')
    expect(achievementCategories[941202]).toBeUndefined()
  })
})
