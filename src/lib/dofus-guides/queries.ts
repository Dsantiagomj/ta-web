import type { Payload } from 'payload'

import { readNoteItems, readSharedQuests } from '@/lib/achievements/queries'
import { readDungeonBosses } from '@/lib/guides/dungeon-bosses'
import { isGuideSlug } from '@/lib/guides/slug'
import type { User } from '@/payload-types'

import { dofusEgg } from './egg'
import {
  countParts,
  dofusRewardNames,
  partQuestRows,
  dungeonNoteLabels,
  type AchievementDoc,
  type AchievementRefDoc,
  type DofusGuideData,
  type DofusGuideDoc,
  type DofusListDoc,
  type PartDoc,
  type QuestGuideDoc,
} from './page'

export interface ReadDofusGuideOptions {
  /** Con un usuario del panel: el último borrador, también En preparación. */
  preview?: { user: User }
}

type Access = { draft: boolean; overrideAccess: false; user?: User }

const relationId = (value: unknown): number | null =>
  typeof value === 'number'
    ? value
    : value && typeof value === 'object' && 'id' in value
      ? (value as { id: number }).id
      : null

/** Los IDs de las páginas de logro y de las guías de misión que enlazan unas partes. */
function partIds(parts: readonly PartDoc[]) {
  const achievements = new Set<number>()
  const guides = new Set<number>()
  const add = (set: Set<number>, value: unknown) => {
    const id = relationId(value)
    if (id !== null) set.add(id)
  }
  // Un logro y las guías que enlazan las misiones que Torre escribe para él.
  const addAchievement = (ref: AchievementRefDoc) => {
    add(achievements, ref.achievement)
    for (const row of ref.ownQuests ?? []) for (const guide of row.guides ?? []) add(guides, guide)
  }
  for (const part of parts) {
    if (part.blockType === 'dofusAchievement') addAchievement(part)
    else if (part.blockType === 'dofusMetalogro') {
      for (const row of part.achievements ?? []) addAchievement(row)
    } else if (part.blockType === 'dofusQuests') {
      for (const row of part.quests ?? []) add(guides, row.guide)
    } else if (part.blockType === 'dofusQuest') add(guides, part.guide)
  }
  return { achievements: [...achievements], guides: [...guides] }
}

/**
 * Las filas de misiones de cada Dofus publicado, por su ID, con sus misiones de DofusDB
 * (partQuestRows): el porcentaje de su tarjeta en el índice (QUEST-2). Aparte de
 * readDofusList, que el menú lee en cada página: solo el índice lo pide. Como un visitante.
 */
export async function readDofusQuestRows(payload: Payload): Promise<Map<number, number[][]>> {
  // Sin select: con él, Payload devuelve vacías las relaciones hasMany de dentro de un array
  // (las misiones de una fila del logro, las guías de una fila de Torre). Con depth 0 son IDs.
  const visitor = { depth: 0, pagination: false, draft: false, overrideAccess: false } as const
  const { docs } = await payload.find({
    collection: 'dofus-guides',
    where: { state: { equals: 'published' } },
    ...visitor,
  })
  const linked = docs.map((doc) => partIds((doc.parts ?? []) as PartDoc[]))
  const pageIds = [...new Set(linked.flatMap((part) => part.achievements))]
  const guideIds = [...new Set(linked.flatMap((part) => part.guides))]
  const [pages, guides] = await Promise.all([
    pageIds.length
      ? payload.find({
          collection: 'achievement-pages',
          where: { id: { in: pageIds } },
          ...visitor,
        })
      : { docs: [] },
    guideIds.length
      ? payload.find({
          collection: 'quest-guides',
          where: { id: { in: guideIds } },
          select: { quest: true },
          ...visitor,
        })
      : { docs: [] },
  ])
  const pageQuests = new Map(
    pages.docs.map((page) => [
      page.id,
      (page.quests ?? []).map((row) => (row.quests ?? []).flatMap((q) => relationId(q) ?? [])),
    ]),
  )
  const guideQuest = new Map(
    guides.docs.flatMap((guide) => {
      const quest = relationId(guide.quest)
      return quest === null ? [] : [[guide.id, quest] as const]
    }),
  )
  const questIds = [...new Set([...[...pageQuests.values()].flat(2), ...guideQuest.values()])]
  const [quests, shared] = await Promise.all([
    questIds.length
      ? payload.find({
          collection: 'quests',
          where: { id: { in: questIds } },
          select: { dofusId: true },
          depth: 0,
          pagination: false,
        })
      : { docs: [] },
    readSharedQuests(payload, questIds),
  ])
  const dofusIdOf = new Map(quests.docs.map((quest) => [quest.id, quest.dofusId]))
  const dofusId = (id: number | null | undefined) =>
    id == null ? null : (dofusIdOf.get(id) ?? null)
  return new Map(
    docs.map((doc) => [
      doc.id,
      partQuestRows(
        (doc.parts ?? []) as PartDoc[],
        (id) => pageQuests.get(id)?.map((row) => row.flatMap((q) => dofusId(q) ?? [])) ?? null,
        (id) => dofusId(guideQuest.get(id)),
        shared,
      ),
    ]),
  )
}

/**
 * Todos los Dofus en el orden de Torre, con el huevo de su objeto y sus cifras (logros y
 * misiones), para el índice, el menú y el anterior y el siguiente de cada guía. Como un visitante: lo publicado.
 */
export async function readDofusList(payload: Payload): Promise<DofusListDoc[]> {
  const { docs } = await payload.find({
    collection: 'dofus-guides',
    sort: ['order', 'name'],
    select: {
      name: true,
      slug: true,
      state: true,
      level: true,
      tag: true,
      color: true,
      aliases: true,
      dofus: true,
      egg: true,
      parts: true,
    },
    // Las partes solo aportan ids (partIds): sin limitar el populate, depth 2 traía cada guía y
    // página de logro enlazada entera, con su media (~5 700 filas de media por llamada, y el
    // menú de Dofus lo lee en cada página).
    populate: {
      items: { image: true, correction: true },
      'quest-guides': { slug: true },
      'achievement-pages': { quests: true },
    },
    depth: 2,
    pagination: false,
    draft: false,
    overrideAccess: false,
  })
  const linked = docs.map((doc) => partIds((doc.parts ?? []) as PartDoc[]))
  const ids = [...new Set(linked.flatMap((part) => part.achievements))]
  const guideIds = [...new Set(linked.flatMap((part) => part.guides))]
  const visibleGuides = new Set(
    guideIds.length
      ? (
          await payload.find({
            collection: 'quest-guides',
            where: { id: { in: guideIds } },
            select: { slug: true },
            depth: 0,
            pagination: false,
            draft: false,
            overrideAccess: false,
          })
        ).docs.map((doc) => doc.id)
      : [],
  )
  const pages = ids.length
    ? (
        await payload.find({
          collection: 'achievement-pages',
          where: { id: { in: ids } },
          select: { quests: true },
          depth: 0,
          pagination: false,
          draft: false,
          overrideAccess: false,
        })
      ).docs
    : []
  const questCount = new Map(pages.map((page) => [page.id, (page.quests ?? []).length]))
  return docs.map((doc) => {
    return {
      id: doc.id,
      name: doc.name,
      slug: doc.slug,
      state: doc.state,
      level: doc.level ?? null,
      tag: doc.tag ?? null,
      color: doc.color ?? null,
      aliases: doc.aliases ?? null,
      egg: dofusEgg(doc),
      ...countParts(
        (doc.parts ?? []) as PartDoc[],
        (id) => questCount.get(id) ?? null,
        (id) => visibleGuides.has(id),
      ),
    }
  })
}

/**
 * La guía de Dofus de un slug y lo que enlaza: sus páginas de logro con sus misiones, las
 * guías publicadas de esas misiones y de las misiones sueltas, los PNJ que las dan, la
 * imagen del jefe de cada mazmorra de Necesitarás y la lista de todos los Dofus. Null si no hay guía que enseñar: a un visitante, una En
 * preparación tampoco (no tiene página).
 */
export async function readDofusGuide(
  payload: Payload,
  slug: string,
  { preview }: ReadDofusGuideOptions = {},
): Promise<Omit<DofusGuideData, 'siteUrl'> | null> {
  if (!isGuideSlug(slug)) return null
  const access: Access = preview
    ? { draft: true, user: preview.user, overrideAccess: false }
    : { draft: false, overrideAccess: false }
  const { docs } = await payload.find({
    collection: 'dofus-guides',
    where: {
      slug: { equals: slug },
      ...(!preview && { state: { equals: 'published' } }),
    },
    // El objeto Dofus y los de Necesitarás con su imagen; logros y guías solo como ID: se
    // leen aparte, con lo que hace falta de cada uno. El slug y el estado, para los enlaces
    // del texto (src/lib/guides/rich-links.ts).
    populate: {
      items: { name: true, image: true, correction: true },
      'achievement-pages': { name: true, slug: true, state: true },
      'quest-guides': { slug: true },
    },
    depth: 2,
    limit: 1,
    pagination: false,
    ...access,
  })
  const guide = docs[0] as unknown as DofusGuideDoc | undefined
  if (!guide) return null

  const ids = partIds(guide.parts ?? [])
  // Lo enlazado siempre como lo ve un visitante: un logro o una guía sin publicar no sale.
  const visitor = { draft: false, overrideAccess: false } as const
  const [achievementDocs, guideDocs, list, dungeonBosses, checklists, noteItems] =
    await Promise.all([
      ids.achievements.length
        ? payload.find({
            collection: 'achievement-pages',
            where: { id: { in: ids.achievements } },
            // Sin select: con él, Payload no puebla las relaciones de dentro del array de
            // misiones. populate limita lo que trae de cada logro y cada misión.
            populate: {
              achievements: { icon: true, correction: true },
              quests: {
                name: true,
                levelMin: true,
                startPositions: true,
                correction: true,
                dofusId: true,
              },
            },
            depth: 2,
            pagination: false,
            ...visitor,
          })
        : { docs: [] },
      ids.guides.length
        ? payload.find({
            collection: 'quest-guides',
            where: { id: { in: ids.guides } },
            select: { slug: true, title: true, quest: true },
            populate: {
              quests: {
                name: true,
                levelMin: true,
                startPositions: true,
                correction: true,
                dofusId: true,
              },
            },
            depth: 1,
            pagination: false,
            ...visitor,
          })
        : { docs: [] },
      readDofusList(payload),
      // Las guías de Dofus no eligen mazmorras a mano: casan por nombre o por jefe.
      readDungeonBosses(payload, dungeonNoteLabels(guide)),
      // La checklist de este Dofus publicada en la web, la primera en el orden de Torre.
      payload.find({
        collection: 'checklists',
        where: { dofusGuide: { equals: guide.id }, state: { equals: 'published' } },
        select: { slug: true },
        sort: 'order',
        limit: 1,
        depth: 0,
        pagination: false,
        ...visitor,
      }),
      // Los objetos que nombran las líneas de Recompensas: salen como objetos en la ficha.
      readNoteItems(payload, dofusRewardNames(guide.rewards)),
    ])
  const achievements = new Map(
    (achievementDocs.docs as unknown as AchievementDoc[]).map((doc) => [doc.id, doc]),
  )
  const questGuides = new Map(
    (guideDocs.docs as unknown as QuestGuideDoc[]).map((doc) => [doc.id, doc]),
  )

  // Las misiones de los logros: su guía publicada y quién las da.
  const quests = [...achievements.values()].flatMap((page) =>
    (page.quests ?? []).flatMap((row) =>
      (row.quests ?? []).flatMap((quest) => (quest && typeof quest === 'object' ? [quest] : [])),
    ),
  )
  const questIds = [...new Set(quests.map((quest) => quest.id))]
  const linkedQuests = [...questGuides.values()].flatMap((doc) => doc.quest?.id ?? [])
  const [published, sharedQuests] = await Promise.all([
    questIds.length
      ? payload.find({
          collection: 'quest-guides',
          where: { quest: { in: questIds } },
          select: { slug: true, quest: true },
          depth: 0,
          pagination: false,
          ...visitor,
        })
      : { docs: [] },
    readSharedQuests(payload, [...new Set([...questIds, ...linkedQuests])]),
  ])
  const guideByQuest = new Map(
    published.docs.flatMap((doc) => {
      const questId = relationId(doc.quest)
      return questId === null ? [] : [[questId, { slug: doc.slug }] as const]
    }),
  )

  const npcIds = [
    ...new Set(
      [
        ...quests,
        ...[...questGuides.values()].flatMap((doc) => (doc.quest ? [doc.quest] : [])),
      ].flatMap((quest) => {
        const npcId = quest.startPositions?.find((start) => start.npcId != null)?.npcId
        return npcId == null ? [] : [npcId]
      }),
    ),
  ]
  const npcs = npcIds.length
    ? (
        await payload.find({
          collection: 'npcs',
          where: { dofusId: { in: npcIds } },
          select: { dofusId: true, renderRight: true, correction: true },
          depth: 1,
          pagination: false,
          ...visitor,
        })
      ).docs
    : []
  const givers = new Map(
    npcs.map((npc) => [npc.dofusId, { renderRight: npc.renderRight, correction: npc.correction }]),
  )

  const checklist = checklists.docs[0]
  return {
    guide,
    achievements,
    questGuides,
    guideByQuest,
    sharedQuests,
    givers,
    list,
    dungeonBosses,
    noteItems,
    ...(checklist && { checklist: { slug: checklist.slug } }),
  }
}
