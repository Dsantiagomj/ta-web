// Consultas de la página pública de un logro, por la API local y siempre con los permisos de
// quien mira (AGENTS.md, Payload rules): un visitante solo recibe lo publicado, y un logro
// En preparación no tiene página. La vista previa del panel enseña el último borrador.

import type { PostgresAdapter } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'

import { slugify } from '@/lib/dofusdb/map-quest'
import { corrected, hiddenByTorre } from '@/lib/game-data/correction'
import { itemIdsByNameKey } from '@/lib/game-data/name-key'
import type { ImageAsset } from '@/components/ui/types'
import { readDungeonBosses } from '@/lib/guides/dungeon-bosses'
import { needKey } from '@/lib/guides/need-notes'
import { findPublishedGuideLinks } from '@/lib/guides/queries'
import { MAIN_WORLD, questSpots } from '@/lib/guides/route'
import type { RichTextState } from '@/lib/guides/page'
import { isGuideSlug } from '@/lib/guides/slug'
import { mediaImageAsset } from '@/lib/media/image-asset'
import { LINKED_PAGES } from '@/lib/site/linked-pages'
import { readAccess, VISITOR, type PreviewOptions } from '@/lib/site/read-access'
import { achievementZoneQuest, type ZoneQuest } from '@/lib/zones/background'
import { readZoneBackground } from '@/lib/zones/read'
import type { AchievementPage, Media } from '@/payload-types'

import { cityGuideSlugs, cityQuests, type CityQuest } from './cities'
import { chainRows, chainWindow, type QuestChain, questChain } from './chain'
import type { MapSubArea } from './achievement-map'
import type { IndexData, IndexGuideDoc } from './metalogros'
import {
  type AchievementPageData,
  dungeonPicks,
  type GuideRef,
  isDungeonNote,
  levelRange,
  noteLabels,
  type NoteItemDoc,
  type PageCities,
  type PageDoc,
  pathNames,
  type QuestDoc,
  questRows,
  rowLevel,
  rowQuestIds,
  type SharedQuests,
  type SharedQuestSet,
  type SiblingDoc,
  splitPaths,
} from './page'

/** La Entrada y el Cierre de Torre. */
type TextOf = { intro?: RichTextState | null; outro?: RichTextState | null }

/**
 * Las páginas de alineamiento con las misiones de cada ciudad, que Torre escribió en su texto y no están
 * enlazadas al logro (cityQuests). Su texto se queda sin esas listas. Las demás páginas, igual. Una guía
 * sin publicar deja su fila sin enlace; una dirección vieja, sin la «ñ», se encuentra por su nombre.
 */
export async function withCityQuests<T extends Pick<PageDoc, 'quests'>>(
  payload: Payload,
  pages: readonly T[],
  { depth, populate }: Pick<Parameters<Payload['find']>[0], 'depth' | 'populate'> = {},
): Promise<T[]> {
  const found = pages.map((page) => {
    if (page.quests?.length) return null
    const { intro, outro } = page as TextOf
    return cityQuests([intro, outro])
  })
  const slugs = found.flatMap(cityGuideSlugs)
  if (slugs.length === 0) return [...pages]
  const { docs } = await payload.find({
    collection: 'quest-guides',
    where: { slug: { in: [...new Set(slugs)] } },
    select: { slug: true, quest: true },
    populate,
    depth,
    pagination: false,
    ...VISITOR,
  })
  const bySlug = new Map(docs.map((doc) => [doc.slug, doc]))
  const guideOf = ({ slug, title }: CityQuest) => {
    const guide = bySlug.get(slug ?? '') ?? bySlug.get(slugify(title))
    const quest = guide?.quest
    return {
      ...(guide && { guide: guide.slug }),
      quest: quest && typeof quest === 'object' ? (quest as QuestDoc) : null,
    }
  }
  return pages.map((page, index) => {
    const own = found[index]
    if (!own) return page
    const cities: PageCities = {
      choice: own.choice,
      paths: own.cities.map(({ city, rows }) => ({
        city,
        rows: rows.map(({ number, title, order, ...row }) => ({
          title,
          ...(number && { number }),
          ...(order && { order }),
          ...guideOf({ title, ...row }),
        })),
      })),
    }
    const [intro, outro] = own.rest
    return { ...page, cities, intro, outro }
  })
}

const relationId = (value: number | { id: number } | null | undefined) =>
  value == null ? null : typeof value === 'number' ? value : value.id

/**
 * Lo que necesita la página de un logro: la página (depth 2: el logro con su icono, el
 * metalogro, las misiones con sus prerrequisitos y los objetos con su icono), los logros
 * del mismo metalogro, las guías publicadas de sus misiones y de sus prerrequisitos, los
 * PNJ que dan cada misión, los objetos que nombran las notas de Necesitarás y la imagen del
 * jefe de cada mazmorra que nombran. Null si no hay página que enseñar.
 */
export async function readAchievementPage(
  payload: Payload,
  slug: string,
  { preview }: PreviewOptions = {},
): Promise<Omit<AchievementPageData, 'siteUrl'> | null> {
  if (!isGuideSlug(slug)) return null
  const access = readAccess(preview)
  const { docs } = await payload.find({
    collection: 'achievement-pages',
    where: {
      slug: { equals: slug },
      ...(!preview && { state: { equals: 'published' } }),
    },
    // Del metalogro solo el nombre y el slug: entero trae sus guías sueltas con cada bloque.
    // De las páginas que enlazan sus textos, y las guías de sus filas, lo de su enlace.
    populate: { ...LINKED_PAGES, 'achievement-groups': { name: true, slug: true } },
    depth: 2,
    limit: 1,
    pagination: false,
    ...access,
  })
  const [page] = await withCityQuests(payload, docs as unknown as PageDoc[], {
    depth: 2,
    populate: LINKED_PAGES,
  })
  if (!page) return null
  // Las filas de donde salen sus misiones: las del panel o las de cada ciudad.
  const rows = page.cities
    ? page.cities.paths.flatMap((path) => path.rows.map(({ quest }) => ({ quests: [quest] })))
    : (page.quests ?? [])

  const groupId = relationId(page.group as number | { id: number } | null)
  const siblings = groupId
    ? ((
        await payload.find({
          collection: 'achievement-pages',
          where: { group: { equals: groupId } },
          sort: ['order', 'name'],
          select: { name: true, slug: true, state: true },
          depth: 0,
          pagination: false,
          ...access,
        })
      ).docs as unknown as SiblingDoc[])
    : []

  const quests = rows.flatMap((row) =>
    (row.quests ?? []).flatMap((quest) => (quest && typeof quest === 'object' ? [quest] : [])),
  )
  const questIds = new Set<number>()
  for (const quest of quests) {
    questIds.add(quest.id)
    for (const previous of quest.prerequisites ?? []) {
      const id = relationId(previous as number | { id: number } | null)
      if (id !== null) questIds.add(id)
    }
  }
  const guides: GuideRef[] = questIds.size
    ? (
        await payload.find({
          collection: 'quest-guides',
          where: { quest: { in: [...questIds] } },
          select: { slug: true, quest: true, summary: { needs: true } },
          // Los objetos de Necesitarás con su nombre y su icono.
          populate: {
            items: { name: true, dofusId: true, superTypeId: true, image: true, correction: true },
            dungeons: { name: true },
          },
          depth: 2,
          pagination: false,
          ...VISITOR,
        })
      ).docs.flatMap((doc) => {
        const questId = relationId(doc.quest as number | { id: number } | null)
        return questId === null
          ? []
          : [{ questId, slug: doc.slug, needs: doc.summary?.needs ?? null }]
      })
    : []

  const npcIds = quests.flatMap((quest) => {
    const npcId = quest.startPositions?.find((position) => position.npcId != null)?.npcId
    return npcId == null ? [] : [npcId]
  })
  const npcs = npcIds.length
    ? (
        await payload.find({
          collection: 'npcs',
          where: { dofusId: { in: npcIds } },
          depth: 1,
          pagination: false,
          overrideAccess: false,
        })
      ).docs
    : []

  const labels = noteLabels(guides)
  const noteItems = await readNoteItems(payload, labels)
  // Las notas que «Necesitarás en total» pinta como mazmorra: las que dicen «mazmorra».
  const dungeonBosses = await readDungeonBosses(payload, labels.filter(isDungeonNote), {
    picks: dungeonPicks(guides),
  })
  // El fondo de zona: el propio de la página o el de la subzona de su primera misión.
  const zoneBackground = await readZoneBackground(payload, {
    override: (page as { background?: Media | number | null }).background,
    quest: achievementZoneQuest(rows as { quests?: (ZoneQuest | number | null)[] }[]),
  })

  const [subAreas, following] = await Promise.all([
    readMapSubAreas(payload, quests),
    page.state === 'published' && groupId ? findNextAchievement(payload, page.id, groupId) : null,
  ])

  return {
    page,
    siblings,
    guides,
    givers: new Map(npcs.map((npc) => [npc.dofusId, npc])),
    noteItems,
    dungeonBosses,
    zoneBackground,
    subAreas,
    following,
  }
}

/** Las subzonas por las que pasan unas misiones: en qué mundo están, cómo se llaman y su paisaje. */
async function readMapSubAreas(
  payload: Payload,
  quests: Parameters<typeof questSpots>[0][],
): Promise<Map<number, MapSubArea>> {
  const ids = new Set(quests.flatMap(questSpots).flatMap(({ subAreaId }) => subAreaId ?? []))
  if (ids.size === 0) return new Map()
  const { docs } = await payload.find({
    collection: 'subareas',
    where: { dofusId: { in: [...ids] } },
    select: { dofusId: true, name: true, worldId: true, background: true },
    depth: 1,
    pagination: false,
    ...VISITOR,
  })
  return new Map(
    docs.map(({ dofusId, name, worldId, background }) => {
      const image = mediaImageAsset(background as Media | number | null | undefined)
      return [dofusId, { name, worldId, ...(image && { background: image }) }]
    }),
  )
}

/** Con qué permisos leen los ayudantes: los de un visitante, o todos para un script. */
interface ReadAccess {
  overrideAccess?: boolean
}

/**
 * Las notas de Necesitarás que nombran un objeto del juego: la página las pinta como ese
 * objeto, con su icono. Casan como needKey, sin mirar mayúsculas, tildes ni espacios de más:
 * Torre escribe «Pixel de Fraktal» y el juego «Píxel de Fraktal». Por el nombre de DofusDB o
 * por el que le dio Torre en su corrección. Si varios se llaman igual, el de ID de DofusDB
 * menor. Las claves del mapa son needKey del nombre del objeto: «Llave De La Fábrica» y
 * «Llave de la fábrica» son una clave, y gana el de ID menor, no el último que se lea.
 */
export async function readNoteItems(
  payload: Payload,
  labels: string[],
  { overrideAccess = false }: ReadAccess = {},
): Promise<Map<string, NoteItemDoc>> {
  const noteItems = new Map<string, NoteItemDoc>()
  const keys = [...new Set(labels.map(needKey).filter(Boolean))]
  if (keys.length === 0) return noteItems
  // Payload no compara sin tildes: los IDs salen de la tabla de nombres, y los objetos, de
  // Payload, con los permisos de quien lee.
  const { rows } = await (payload.db as unknown as PostgresAdapter).drizzle.execute<{
    id: number
  }>(itemIdsByNameKey(keys))
  if (rows.length === 0) return noteItems
  const { docs } = await payload.find({
    collection: 'items',
    where: { id: { in: rows.map((row) => row.id) } },
    select: {
      name: true,
      dofusId: true,
      typeId: true,
      superTypeId: true,
      image: true,
      correction: true,
    },
    sort: 'dofusId',
    depth: 1,
    pagination: false,
    overrideAccess,
  })
  for (const item of docs) {
    for (const name of [item.name, item.correction?.name?.trim()]) {
      const key = name ? needKey(name) : ''
      if (key && !noteItems.has(key)) noteItems.set(key, item as NoteItemDoc)
    }
  }
  return noteItems
}

interface AchievementLink {
  name: string
  slug: string
  published: boolean
}

/** La página de logro de una misión, para las migas, el subtítulo y el final de su guía. */
export interface GuideAchievement {
  page: AchievementLink
  group: { name: string; slug: string } | null
  /** Su lugar entre las misiones de la página: la 2 de 3. */
  position: number
  total: number
  /** La misión con las que van antes y después (./chain.ts), en el logro de su misión siguiente. */
  chain: (QuestChain & { page: AchievementLink }) | null
  /** Con la última misión de ese logro, el siguiente de su metalogro. */
  next: NextAchievement | null
}

/** El logro que sigue en el metalogro, para el final de la última guía de un logro. */
export interface NextAchievement {
  name: string
  slug: string
  levels?: string
  /** Dónde empieza su primera misión: «Pandala». */
  zone?: string
  /** El paisaje de su página (readZoneBackground). */
  scene: ImageAsset | null
  /** Quien da su primera misión. */
  giver?: ImageAsset
}

/**
 * La página de logro en la que está una misión, con su metalogro y el lugar de la misión
 * en ella. Si está en varias, la primera por orden. Una En preparación también vale, pero
 * se dice: las migas no la enlazan, porque no tiene página. La cadena del final es la de `own`,
 * el logro en el que DofusDB pone la misión y del que sale su misión siguiente (findNextQuest).
 */
export async function findGuideAchievement(
  payload: Payload,
  questId: number | null | undefined,
  own?: { dofusId?: number | null } | null,
): Promise<GuideAchievement | null> {
  if (questId == null) return null
  const { docs } = await payload.find({
    collection: 'achievement-pages',
    where: { 'quests.quests': { in: [questId] } },
    sort: ['order', 'name'],
    // De las misiones de sus filas, solo cuáles son y cómo se llaman.
    populate: { ...LINKED_PAGES, quests: { dofusId: true, name: true, correction: true } },
    depth: 1,
    pagination: false,
    ...VISITOR,
  })
  const page = docs[0]
  if (!page) return null
  const rows = page.quests ?? []
  const index = rows.findIndex((row) =>
    (row.quests ?? []).some((quest) => relationId(quest as number | { id: number }) === questId),
  )
  const group = typeof page.group === 'object' && page.group ? page.group : null
  const ownId = own?.dofusId
  const chained =
    docs.find(
      ({ achievement }) =>
        ownId != null && typeof achievement === 'object' && achievement?.dofusId === ownId,
    ) ?? page
  const doc = chained as unknown as PageDoc
  const all = chainRows(questRows(doc), pathNames(doc), questId)
  const last = all !== null && all.index === all.rows.length - 1
  const chainedGroup = relationId(chained.group)
  const seen = all && chainWindow(all.rows, all.index)
  const [guides, next] = await Promise.all([
    findPublishedGuideLinks(
      payload,
      (seen?.rows ?? []).flatMap((row) => row.quests.map((quest) => quest.id)),
    ),
    last && chainedGroup != null ? findNextAchievement(payload, chained.id, chainedGroup) : null,
  ])
  return {
    page: achievementLink(page),
    group: group && { name: group.name, slug: group.slug },
    position: index + 1,
    total: rows.length,
    chain: seen && {
      ...questChain(seen, new Map(guides.map((guide) => [guide.questId, guide]))),
      page: achievementLink(chained),
    },
    next,
  }
}

const achievementLink = (page: AchievementPage): AchievementLink => ({
  name: page.name,
  slug: page.slug,
  published: page.state === 'published',
})

/** El primer logro publicado que sigue a este en su metalogro; al final, null. */
async function findNextAchievement(
  payload: Payload,
  pageId: number,
  groupId: number,
): Promise<NextAchievement | null> {
  const { docs } = await payload.find({
    collection: 'achievement-pages',
    where: { group: { equals: groupId } },
    sort: ['order', 'name'],
    select: { state: true },
    depth: 0,
    pagination: false,
    ...VISITOR,
  })
  const at = docs.findIndex((doc) => doc.id === pageId)
  const next = at < 0 ? undefined : docs.slice(at + 1).find((doc) => doc.state === 'published')
  if (!next) return null
  const page = await payload.findByID({
    collection: 'achievement-pages',
    id: next.id,
    populate: {
      ...LINKED_PAGES,
      quests: {
        levelMin: true,
        zone: true,
        correction: true,
        startPositions: true,
        stages: true,
      },
    },
    depth: 1,
    ...VISITOR,
  })
  const rows = questRows(page as unknown as PageDoc)
  const levels = levelRange(rows.map((row) => rowLevel(row.quests)))
  const first = achievementZoneQuest(page.quests)
  const zone = first?.zone?.trim()
  const giver = await readGiver(payload, first)
  return {
    name: page.name,
    slug: page.slug,
    ...(levels && { levels }),
    ...(zone && { zone }),
    scene: await readZoneBackground(payload, { override: page.background, quest: first }),
    ...(giver && { giver }),
  }
}

/** El render de quien da una misión, si tiene y Torre no lo ocultó. */
async function readGiver(
  payload: Payload,
  quest: { startPositions?: { npcId?: number | null }[] | null } | null,
): Promise<ImageAsset | null> {
  const npcId = quest?.startPositions?.find((position) => position.npcId != null)?.npcId
  if (npcId == null) return null
  const { docs } = await payload.find({
    collection: 'npcs',
    where: { dofusId: { equals: npcId } },
    select: { renderRight: true, renderLeft: true, correction: true },
    limit: 1,
    depth: 1,
    ...VISITOR,
  })
  const [npc] = docs
  if (!npc || hiddenByTorre(npc)) return null
  const { renderLeft, renderRight } = corrected(npc)
  return mediaImageAsset((renderLeft ?? renderRight) as Media | number | null | undefined)
}

/**
 * De unas misiones (por su ID de Payload), las que un logro junta en una fila que las pide todas
 * (asksAll), con las que van con ellas y si una sola guía publicada las explica: esa guía las
 * marca todas, porque las demás no tienen otra. Por su ID de DofusDB, la clave del progreso.
 */
export async function readSharedQuests(
  payload: Payload,
  questIds: readonly number[],
): Promise<SharedQuests> {
  const shared = new Map<number, SharedQuestSet>()
  if (questIds.length === 0) return shared
  const visitor = { pagination: false, ...VISITOR } as const
  const { docs } = await payload.find({
    collection: 'achievement-pages',
    where: { 'quests.quests': { in: [...questIds] } },
    sort: ['order', 'name'],
    // Sin select: con él, Payload no trae las relaciones de dentro del array.
    populate: {
      achievements: { quests: { quests: true } },
      quests: { dofusId: true, correction: true },
      'achievement-groups': { slug: true },
      // Lo que esta lectura no usa, lo mínimo.
      ...LINKED_PAGES,
      items: { dofusId: true },
    },
    depth: 2,
    ...visitor,
  })
  const rows = (docs as unknown as PageDoc[]).flatMap((page) => {
    const { common, paths } = splitPaths(questRows(page), pathNames(page))
    return [...common, ...paths.flatMap((path) => path.rows)].filter((row) => row.all)
  })
  if (rows.length === 0) return shared
  const guided = new Map<number, number>()
  const guides = await payload.find({
    collection: 'quest-guides',
    where: { quest: { in: rows.flatMap((row) => row.quests.map((quest) => quest.id)) } },
    select: { quest: true },
    depth: 0,
    ...visitor,
  })
  for (const guide of guides.docs) {
    const id = relationId(guide.quest as number | { id: number } | null)
    if (id !== null) guided.set(id, (guided.get(id) ?? 0) + 1)
  }
  for (const row of rows) {
    const count = row.quests.reduce((total, quest) => total + (guided.get(quest.id) ?? 0), 0)
    const set = { ids: rowQuestIds(row.quests), oneGuide: count === 1 }
    for (const id of set.ids) if (!shared.has(id)) shared.set(id, set)
  }
  return shared
}

/**
 * Lo que pinta el índice de metalogros, como un visitante: los metalogros publicados con su
 * representante, sus páginas de logro en orden (también las En preparación, que se ven
 * apagadas) con el icono y las misiones, y todas las guías publicadas (título y slug).
 */
export async function readMetalogrosIndex(payload: Payload): Promise<IndexData> {
  const groups = await payload.find({
    collection: 'achievement-groups',
    depth: 2,
    populate: {
      npcs: { name: true, renderRight: true, correction: true },
      monsters: { name: true, image: true, correction: true },
      // Las guías sueltas van por id: su título y su slug se leen aparte, solo las publicadas.
      // Enteras eran cada bloque y cada imagen de cientos de guías en cada lectura.
      'quest-guides': { slug: true },
    },
    pagination: false,
    ...VISITOR,
  })
  const pages = await payload.find({
    collection: 'achievement-pages',
    where: { group: { exists: true } },
    sort: ['order', 'name'],
    // Solo lo que pinta el índice: el texto y las recompensas de cada logro eran casi la mitad de
    // la lectura. `quests: true` a secas dejaría vacías las misiones de cada fila.
    select: {
      name: true,
      slug: true,
      state: true,
      group: true,
      achievement: true,
      paths: { name: true },
      quests: { name: true, quests: true },
    },
    depth: 2,
    populate: {
      // Los objetivos y sus misiones: solo si son los mismos se sabe que no pide algo más.
      // `quests: true` a secas deja vacías las misiones de cada objetivo (hasMany en un array).
      achievements: {
        icon: true,
        correction: true,
        objectives: { name: true },
        quests: { quests: true },
      },
      quests: {
        dofusId: true,
        name: true,
        levelMin: true,
        startCriterion: true,
        correction: true,
        startPositions: { x: true, y: true, subAreaId: true },
        stages: { objectives: { x: true, y: true, subAreaId: true } },
      },
      'achievement-groups': { name: true, slug: true },
    },
    pagination: false,
    ...VISITOR,
  })
  // Las de alineamiento no tienen misiones enlazadas: están en su texto, que las demás no necesitan.
  const texts = await payload.find({
    collection: 'achievement-pages',
    where: { and: [{ group: { exists: true } }, { 'quests.id': { exists: false } }] },
    select: { intro: true, outro: true },
    depth: 0,
    pagination: false,
    ...VISITOR,
  })
  const withText = await withCityQuests(payload, texts.docs as unknown as (PageDoc & TextOf)[], {
    depth: 1,
    populate: { quests: { dofusId: true, name: true, levelMin: true, correction: true } },
  })
  const cities = new Map(withText.map((page) => [page.id, page.cities]))
  // Todas las guías publicadas, con lo que dice de su misión el juego: las de «Otras guías» y, para la
  // búsqueda del índice, las que no están en la fila de ningún logro.
  const guides = (
    await payload.find({
      collection: 'quest-guides',
      select: { title: true, slug: true, quest: true },
      sort: 'title',
      depth: 1,
      populate: {
        quests: {
          dofusId: true,
          levelMin: true,
          repeats: true,
          categoryId: true,
          correction: true,
          startPositions: { subAreaId: true },
        },
      },
      pagination: false,
      ...VISITOR,
    })
  ).docs as unknown as (IndexGuideDoc & { id: number })[]
  const { docs: subAreas } = await payload.find({
    collection: 'subareas',
    select: { dofusId: true, worldId: true, areaDofusId: true },
    depth: 0,
    pagination: false,
    ...VISITOR,
  })
  return {
    elsewhere: new Set(
      subAreas
        .filter(({ worldId }) => worldId != null && worldId !== MAIN_WORLD)
        .map(({ dofusId }) => dofusId),
    ),
    areas: new Map(
      subAreas.flatMap((it) => (it.areaDofusId == null ? [] : [[it.dofusId, it.areaDofusId]])),
    ),
    groups: groups.docs as unknown as IndexData['groups'],
    pages: (pages.docs as unknown as IndexData['pages']).map((page) => {
      const own = cities.get(page.id)
      return own ? { ...page, cities: own } : page
    }),
    guides: new Map(guides.map(({ id, title, slug, quest }) => [id, { title, slug, quest }])),
  }
}
