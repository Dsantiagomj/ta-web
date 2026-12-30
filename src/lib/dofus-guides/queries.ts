import type { Payload } from 'payload'

import { readNoteItems, readSharedQuests } from '@/lib/achievements/queries'
import { chooseDungeonBosses, readDungeonBosses } from '@/lib/guides/dungeon-bosses'
import { needKey } from '@/lib/guides/need-notes'
import { isGuideSlug } from '@/lib/guides/slug'
import { mediaImageAsset } from '@/lib/media/image-asset'
import { LINKED_PAGES } from '@/lib/site/linked-pages'
import { readAccess, VISITOR, type PreviewOptions } from '@/lib/site/read-access'
import { questSubAreaId } from '@/lib/zones/background'
import { readZoneScenes } from '@/lib/zones/read'

import { dofusEgg } from './egg'
import {
  countParts,
  dofusNeedNames,
  dofusRewardNames,
  partQuestRows,
  dungeonNeedEntries,
  dungeonNoteLabels,
  partViews,
  prerequisiteSlugs,
  type AchievementDoc,
  type AchievementRefDoc,
  type DofusGuideData,
  type DofusGuideDoc,
  type DofusListDoc,
  type PartDoc,
  type PrerequisiteGuideDoc,
  type QuestGuideDoc,
} from './page'
import { bossFigure } from './places'
import { sharedDungeons, type AskedDungeon, type SharedDungeon } from './shared-dungeons'
import { dofusSteps, type DofusSteps } from './steps'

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

/** Lo que se lee de la misión de una guía o de un logro. */
const QUEST_FIELDS = {
  name: true,
  levelMin: true,
  startPositions: true,
  correction: true,
  dofusId: true,
} as const

/**
 * Lo que enlazan unas partes, siempre como lo ve un visitante: un logro o una guía sin publicar
 * no sale. Las páginas de logro con sus misiones, las guías publicadas de esas misiones y de las
 * sueltas, y las misiones que un logro pide juntas. Sirve para una guía o para todas a la vez.
 */
async function readPartLinks(payload: Payload, parts: readonly PartDoc[]) {
  const ids = partIds(parts)
  const [achievementDocs, guideDocs] = await Promise.all([
    ids.achievements.length
      ? payload.find({
          collection: 'achievement-pages',
          where: { id: { in: ids.achievements } },
          // Sin select: con él, Payload no puebla las relaciones de dentro del array de
          // misiones. populate limita lo que trae de cada logro y cada misión.
          populate: {
            ...LINKED_PAGES,
            achievements: { icon: true, correction: true },
            quests: QUEST_FIELDS,
          },
          depth: 2,
          pagination: false,
          ...VISITOR,
        })
      : { docs: [] },
    ids.guides.length
      ? payload.find({
          collection: 'quest-guides',
          where: { id: { in: ids.guides } },
          select: { slug: true, title: true, quest: true },
          populate: { quests: QUEST_FIELDS },
          depth: 1,
          pagination: false,
          ...VISITOR,
        })
      : { docs: [] },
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
  const linkedQuests = [...questGuides.values()].flatMap((doc) => (doc.quest ? [doc.quest] : []))
  const [published, sharedQuests] = await Promise.all([
    questIds.length
      ? payload.find({
          collection: 'quest-guides',
          where: { quest: { in: questIds } },
          select: { slug: true, quest: true },
          depth: 0,
          pagination: false,
          ...VISITOR,
        })
      : { docs: [] },
    readSharedQuests(payload, [...new Set([...questIds, ...linkedQuests.map(({ id }) => id)])]),
  ])
  const guideByQuest = new Map(
    published.docs.flatMap((doc) => {
      const questId = relationId(doc.quest)
      return questId === null ? [] : [[questId, { slug: doc.slug }] as const]
    }),
  )
  return {
    achievements,
    questGuides,
    guideByQuest,
    sharedQuests,
    quests: [...quests, ...linkedQuests],
  }
}

/**
 * Lo que se hace para conseguir cada Dofus publicado (dofusSteps), el camino del índice, y la
 * checklist de cada uno, publicado o no, por su ID. Una lectura para todos, no una por Dofus.
 * Como un visitante.
 */
export async function readDofusSteps(
  payload: Payload,
): Promise<{ steps: Map<number, DofusSteps>; checklists: Map<number, string> }> {
  // Sin select, como readDofusQuestRows. Con depth 0, las partes solo traen IDs.
  const [{ docs }, listed] = await Promise.all([
    payload.find({
      collection: 'dofus-guides',
      where: { state: { equals: 'published' } },
      depth: 0,
      pagination: false,
      ...VISITOR,
    }),
    payload.find({
      collection: 'checklists',
      where: { dofusGuide: { exists: true }, state: { equals: 'published' } },
      select: { slug: true, dofusGuide: true },
      sort: 'order',
      depth: 0,
      pagination: false,
      ...VISITOR,
    }),
  ])
  const links = await readPartLinks(
    payload,
    docs.flatMap((doc) => (doc.parts ?? []) as PartDoc[]),
  )
  // La primera en el orden de Torre, como en su página.
  const checklists = new Map<number, string>()
  for (const { slug, dofusGuide } of listed.docs) {
    const id = relationId(dofusGuide)
    if (id !== null && !checklists.has(id)) checklists.set(id, `/${slug}`)
  }
  const steps = new Map(
    docs.map((doc) => {
      const parts = (doc.parts ?? []) as PartDoc[]
      const checklist = checklists.get(doc.id)
      const own = dofusSteps(partViews({ ...links, givers: new Map(), guide: { parts } }), doc.slug)
      return [doc.id, { ...own, ...(checklist && { checklist }) }]
    }),
  )
  return { steps, checklists }
}

/**
 * Las mazmorras que piden varios Dofus publicados en su Necesitarás (sharedDungeons), con su jefe.
 * Una que depende del nivel, con varias opciones, no cuenta: cada uno haría la suya. Como un
 * visitante.
 */
export async function readSharedDungeons(payload: Payload): Promise<SharedDungeon[]> {
  const { docs } = await payload.find({
    collection: 'dofus-guides',
    where: { state: { equals: 'published' } },
    select: { slug: true, needs: true },
    sort: 'order',
    depth: 0,
    pagination: false,
    ...VISITOR,
  })
  const guides = docs.map((doc) => ({
    slug: doc.slug,
    labels: dungeonNeedEntries(doc as unknown as Pick<DofusGuideDoc, 'needs'>).flatMap((options) =>
      options.length === 1 ? [options[0]!.label] : [],
    ),
  }))
  const notes = await chooseDungeonBosses(
    payload,
    guides.flatMap(({ labels }) => labels),
  )
  return sharedDungeons(
    guides.map(({ slug, labels }) => ({
      slug,
      dungeons: labels.flatMap((label): AskedDungeon[] => {
        const { dungeon, image } = notes.get(needKey(label)) ?? {}
        if (!dungeon) return []
        const figure = dungeon.boss && bossFigure(dungeon.boss.dofusId)
        const small = figure ? undefined : mediaImageAsset(image)?.src
        return [
          {
            id: dungeon.id,
            name: dungeon.boss?.name ?? dungeon.name,
            ...(figure && { figure }),
            ...(small && { image: small }),
          },
        ]
      }),
    })),
  )
}

/**
 * Las filas de misiones de cada Dofus publicado, por su ID, con sus misiones de DofusDB
 * (partQuestRows): el porcentaje de su tarjeta en el índice (QUEST-2). Aparte de
 * readDofusList, que el menú lee en cada página: solo el índice lo pide. Como un visitante.
 */
export async function readDofusQuestRows(payload: Payload): Promise<Map<number, number[][]>> {
  // Sin select: con él, Payload devuelve vacías las relaciones hasMany de dentro de un array
  // (las misiones de una fila del logro, las guías de una fila de Torre). Con depth 0 son IDs.
  const visitor = { depth: 0, pagination: false, ...VISITOR } as const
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
      (page.quests ?? []).map((row) => ({
        name: row.name ?? '',
        quests: (row.quests ?? []).flatMap((q) => relationId(q) ?? []),
      })),
    ]),
  )
  const guideQuest = new Map(
    guides.docs.flatMap((guide) => {
      const quest = relationId(guide.quest)
      return quest === null ? [] : [[guide.id, quest] as const]
    }),
  )
  const questIds = [
    ...new Set([
      ...[...pageQuests.values()].flat().flatMap(({ quests }) => quests),
      ...guideQuest.values(),
    ]),
  ]
  const [quests, shared] = await Promise.all([
    questIds.length
      ? payload.find({
          collection: 'quests',
          where: { id: { in: questIds } },
          select: { dofusId: true },
          ...visitor,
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
        (id) =>
          pageQuests
            .get(id)
            ?.map(({ name, quests }) => ({ name, ids: quests.flatMap((q) => dofusId(q) ?? []) })) ??
          null,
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
      ...LINKED_PAGES,
      items: { image: true, correction: true },
      'achievement-pages': { quests: true },
    },
    depth: 2,
    pagination: false,
    ...VISITOR,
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
            ...VISITOR,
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
          ...VISITOR,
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
  { preview }: PreviewOptions = {},
): Promise<Omit<DofusGuideData, 'siteUrl'> | null> {
  if (!isGuideSlug(slug)) return null
  const access = readAccess(preview)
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
      ...LINKED_PAGES,
      items: { name: true, image: true, correction: true },
      'achievement-pages': { name: true, ...LINKED_PAGES['achievement-pages'] },
    },
    depth: 2,
    limit: 1,
    pagination: false,
    ...access,
  })
  const guide = docs[0] as unknown as DofusGuideDoc | undefined
  if (!guide) return null

  const previous = prerequisiteSlugs(guide.prerequisites)
  const [links, list, dungeonBosses, checklists, noteItems, before] = await Promise.all([
    readPartLinks(payload, guide.parts ?? []),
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
      ...VISITOR,
    }),
    // Los objetos que nombran las líneas de Recompensas y las notas de Necesitarás: salen como
    // objetos, con su icono.
    readNoteItems(payload, [...dofusRewardNames(guide.rewards), ...dofusNeedNames(guide)]),
    // Las misiones de Prerrequisitos: quién las da, dónde y su nivel.
    previous.length
      ? payload.find({
          collection: 'quest-guides',
          where: { slug: { in: previous } },
          select: { slug: true, quest: true, summary: { zone: true, level: true } },
          populate: { quests: { ...QUEST_FIELDS, zone: true } },
          depth: 1,
          pagination: false,
          ...VISITOR,
        })
      : { docs: [] },
  ])
  const prerequisiteGuides = new Map(
    before.docs.map((doc) => [doc.slug, doc as unknown as PrerequisiteGuideDoc]),
  )
  const { quests: own, ...linked } = links
  const quests = [
    ...own,
    ...[...prerequisiteGuides.values()].flatMap(({ quest }) => (quest ? [quest] : [])),
  ]
  const npcIds = [
    ...new Set(
      quests.flatMap((quest) => {
        const npcId = quest.startPositions?.find((start) => start.npcId != null)?.npcId
        return npcId == null ? [] : [npcId]
      }),
    ),
  ]
  // El paisaje de cada misión: el de la subzona donde empieza.
  const zoneOf = new Map(
    own.flatMap((quest) => {
      const zone = questSubAreaId(quest)
      return zone === null || quest.dofusId == null ? [] : [[quest.dofusId, zone] as const]
    }),
  )
  const [scenes, npcs] = await Promise.all([
    readZoneScenes(payload, [...zoneOf.values()]),
    npcIds.length
      ? payload.find({
          collection: 'npcs',
          where: { dofusId: { in: npcIds } },
          select: { dofusId: true, renderRight: true, correction: true },
          depth: 1,
          pagination: false,
          ...VISITOR,
        })
      : { docs: [] },
  ])
  const givers = new Map(
    npcs.docs.map((npc) => [
      npc.dofusId,
      { renderRight: npc.renderRight, correction: npc.correction },
    ]),
  )

  const questPlaces = new Map(
    [...zoneOf].flatMap(([quest, zone]) => {
      const scene = scenes.get(zone)
      return scene ? [[quest, { scene }] as const] : []
    }),
  )

  const checklist = checklists.docs[0]
  return {
    guide,
    ...linked,
    givers,
    questPlaces,
    prerequisiteGuides,
    list,
    dungeonBosses,
    noteItems,
    ...(checklist && { checklist: { slug: checklist.slug } }),
  }
}
