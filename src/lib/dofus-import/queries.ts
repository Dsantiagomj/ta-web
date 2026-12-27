// El catálogo con el que se leen las capturas de Dofus, con lo que ya hay en la base: las misiones
// y los logros importados de DofusDB. Con los nombres del juego y no los que corrigió Torre, porque
// son los que salen en la captura; por lo mismo, lo que Torre ocultó también está.
import type { Payload } from 'payload'

import { ACHIEVEMENT_PAGES_TAG } from '@/lib/achievements/cache'
import { GUIDE_PAGES_TAG } from '@/lib/guides/cache'
import { cachedList } from '@/lib/site/cached-read'
import { VISITOR } from '@/lib/site/read-access'

import type { ReadingData } from './catalog'

/** «Misiones», entre las categorías de logros del juego. */
const QUEST_ACHIEVEMENTS = 8

const EVERYTHING = { depth: 0, pagination: false, ...VISITOR } as const

const idOf = (value: number | { id: number } | null | undefined) =>
  typeof value === 'object' ? value?.id : value

/** Sin caché: la de la página es readReadingData. */
export async function buildReadingData(payload: Payload): Promise<ReadingData> {
  const [quests, categories] = await Promise.all([
    payload.find({
      collection: 'quests',
      select: {
        dofusId: true,
        name: true,
        categoryId: true,
        levelMin: true,
        prerequisites: true,
      },
      sort: 'dofusId',
      ...EVERYTHING,
    }),
    payload.find({
      collection: 'achievement-categories',
      where: { 'parent.dofusId': { equals: QUEST_ACHIEVEMENTS } },
      ...EVERYTHING,
    }),
  ])
  // Sin `select`: con él, Payload devuelve vacías las misiones de cada fila.
  const achievements = await payload.find({
    collection: 'achievements',
    where: { category: { in: categories.docs.map(({ id }) => id) } },
    sort: 'dofusId',
    ...EVERYTHING,
  })

  const questId = new Map(quests.docs.map(({ id, dofusId }) => [id, dofusId]))
  const categoryId = new Map(categories.docs.map(({ id, dofusId }) => [id, dofusId]))
  const toDofus = (value: number | { id: number }) => questId.get(idOf(value)!) ?? []

  // La base dice para qué logros cuenta cada uno; aquí hace falta lo contrario.
  const needs = new Map<number, number[]>()
  for (const { dofusId, countsFor } of achievements.docs)
    for (const meta of countsFor ?? [])
      if (meta.dofusId != null)
        needs.set(meta.dofusId, [...(needs.get(meta.dofusId) ?? []), dofusId])

  return {
    quests: quests.docs.map((quest) => [
      quest.dofusId,
      quest.name,
      quest.categoryId ?? 0,
      quest.levelMin ?? null,
      (quest.prerequisites ?? []).flatMap(toDofus),
    ]),
    achievements: achievements.docs.map((achievement) => [
      achievement.dofusId,
      achievement.name,
      categoryId.get(idOf(achievement.category)!) ?? 0,
      // Varias misiones en una fila son alternativas: no se sabe cuál se hizo.
      (achievement.quests ?? []).flatMap(({ quests: row }) =>
        row?.length === 1 ? toDofus(row[0]!) : [],
      ),
      needs.get(achievement.dofusId) ?? [],
    ]),
    achievementCategories: Object.fromEntries(
      categories.docs.map(({ dofusId, name }) => [dofusId, name]),
    ),
  }
}

/** Lo mismo, en la caché de datos. Lo que cambia la importación se ve en un día como mucho. */
export const readReadingData = cachedList(
  'dofus-import-data',
  [GUIDE_PAGES_TAG, ACHIEVEMENT_PAGES_TAG],
  buildReadingData,
)
