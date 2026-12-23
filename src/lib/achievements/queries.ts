// Consultas de la página pública de un logro, por la API local y siempre con los permisos de
// quien mira (AGENTS.md, Payload rules): un visitante solo recibe lo publicado, y un logro
// En preparación no tiene página. La vista previa del panel enseña el último borrador.

import { sql, type PostgresAdapter } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'

import { readDungeonBosses } from '@/lib/guides/dungeon-bosses'
import { needKey } from '@/lib/guides/need-notes'
import { isGuideSlug } from '@/lib/guides/slug'
import { achievementZoneQuest, type ZoneQuest } from '@/lib/zones/background'
import { readZoneBackground } from '@/lib/zones/read'
import type { Media, User } from '@/payload-types'

import type { IndexData } from './metalogros'
import {
  type AchievementPageData,
  dungeonPicks,
  type GuideRef,
  isDungeonNote,
  noteLabels,
  type NoteItemDoc,
  type PageDoc,
  pathNames,
  questRows,
  rowQuestIds,
  type SharedQuests,
  type SharedQuestSet,
  type SiblingDoc,
  splitPaths,
} from './page'

export interface ReadAchievementOptions {
  /** Vista previa desde el panel: el último borrador, también En preparación. */
  preview?: { user: User | null }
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
  { preview }: ReadAchievementOptions = {},
): Promise<Omit<AchievementPageData, 'siteUrl'> | null> {
  if (!isGuideSlug(slug)) return null
  const access = preview
    ? { draft: true, user: preview.user, overrideAccess: false }
    : { draft: false, overrideAccess: false }
  const { docs } = await payload.find({
    collection: 'achievement-pages',
    where: {
      slug: { equals: slug },
      ...(!preview && { state: { equals: 'published' } }),
    },
    // Del metalogro solo el nombre y el slug: entero trae sus guías sueltas con cada bloque.
    populate: { 'achievement-groups': { name: true, slug: true } },
    depth: 2,
    limit: 1,
    pagination: false,
    ...access,
  })
  const page = docs[0] as PageDoc | undefined
  if (!page) return null

  const groupId = relationId(page.group as number | { id: number } | null)
  const siblings = groupId
    ? ((
        await payload.find({
          collection: 'achievement-pages',
          where: { group: { equals: groupId } },
          sort: ['order', 'name'],
          // Sin select: con él, Payload no trae las relaciones de dentro del array. populate
          // limita lo que trae de cada logro y cada misión.
          populate: {
            // Los objetivos: el anterior y el siguiente sin misiones dicen cuántos tienen.
            achievements: { icon: true, correction: true, objectives: true },
            quests: { levelMin: true, correction: true },
            'achievement-groups': { name: true, slug: true },
          },
          depth: 2,
          pagination: false,
          ...access,
        })
      ).docs as unknown as SiblingDoc[])
    : []

  const quests = (page.quests ?? []).flatMap((row) =>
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
          draft: false,
          overrideAccess: false,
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
    quest: achievementZoneQuest(page.quests as { quests?: (ZoneQuest | number | null)[] }[]),
  })

  return {
    page,
    siblings,
    guides,
    givers: new Map(npcs.map((npc) => [npc.dofusId, npc])),
    noteItems,
    dungeonBosses,
    zoneBackground,
  }
}

/** Con qué permisos leen los ayudantes: los de un visitante, o todos para un script. */
interface ReadAccess {
  overrideAccess?: boolean
}

// needKey en SQL: sin mayúsculas, tildes, puntuación ni espacios de más. translate quita las
// tildes (también de las mayúsculas, así lower no depende del locale de la base). La clase
// POSIX y no «\W»: en un template literal «\W» llega a Postgres como una «W». Lo que no es
// letra ni número pasa a un espacio, como en needKey (JS).
// Más el macrón y el caron que trae el catálogo («chafer Rōnin», «Dǒulì»).
const ACCENTED = 'ÁÀÄÂÉÈËÊÍÌÏÎÓÒÖÔÚÙÜÛÑÇáàäâéèëêíìïîóòöôúùüûñçŌōǑǒ'
const PLAIN = 'aaaaeeeeiiiioooouuuunc'.repeat(2) + 'oooo'
const folded = (column: string) =>
  sql`lower(trim(regexp_replace(translate(${sql.identifier(column)}, ${ACCENTED}, ${PLAIN}), '[^[:alnum:]]+', ' ', 'g')))`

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
  }>(sql`
    SELECT DISTINCT "_parent_id" AS "id" FROM "items_locales"
    WHERE ${folded('name')} IN ${keys} OR ${folded('correction_name')} IN ${keys}
  `)
  if (rows.length === 0) return noteItems
  const { docs } = await payload.find({
    collection: 'items',
    where: { id: { in: rows.map((row) => row.id) } },
    select: { name: true, dofusId: true, superTypeId: true, image: true, correction: true },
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

/** La página de logro de una misión, para las migas y el subtítulo de su guía. */
export interface GuideAchievement {
  page: { name: string; slug: string; published: boolean }
  group: { name: string; slug: string } | null
  /** Su lugar entre las misiones de la página: la 2 de 3. */
  position: number
  total: number
}

/**
 * La página de logro en la que está una misión, con su metalogro y el lugar de la misión
 * en ella. Si está en varias, la primera por orden. Una En preparación también vale, pero
 * se dice: las migas no la enlazan, porque no tiene página.
 */
export async function findGuideAchievement(
  payload: Payload,
  questId: number | null | undefined,
): Promise<GuideAchievement | null> {
  if (questId == null) return null
  const { docs } = await payload.find({
    collection: 'achievement-pages',
    where: { 'quests.quests': { in: [questId] } },
    sort: ['order', 'name'],
    depth: 1,
    limit: 1,
    pagination: false,
    draft: false,
    overrideAccess: false,
  })
  const page = docs[0]
  if (!page) return null
  const rows = page.quests ?? []
  const index = rows.findIndex((row) =>
    (row.quests ?? []).some((quest) => relationId(quest as number | { id: number }) === questId),
  )
  const group = typeof page.group === 'object' && page.group ? page.group : null
  return {
    page: { name: page.name, slug: page.slug, published: page.state === 'published' },
    group: group && { name: group.name, slug: group.slug },
    position: index + 1,
    total: rows.length,
  }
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
  const visitor = { pagination: false, draft: false, overrideAccess: false } as const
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
      items: { dofusId: true },
      'quest-guides': { slug: true },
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
    draft: false,
    overrideAccess: false,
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
      quests: { dofusId: true, name: true, levelMin: true, correction: true },
      'achievement-groups': { name: true, slug: true },
    },
    pagination: false,
    draft: false,
    overrideAccess: false,
  })
  // Todas las guías publicadas, solo título y slug: las de «Otras guías» del panel y, para
  // la búsqueda del índice, las que no están en la fila de ningún logro.
  const guides = (
    await payload.find({
      collection: 'quest-guides',
      select: { title: true, slug: true },
      sort: 'title',
      depth: 0,
      pagination: false,
      draft: false,
      overrideAccess: false,
    })
  ).docs
  return {
    groups: groups.docs as unknown as IndexData['groups'],
    pages: pages.docs as unknown as IndexData['pages'],
    guides: new Map(guides.map((guide) => [guide.id, { title: guide.title, slug: guide.slug }])),
  }
}
