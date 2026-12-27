import type { Payload, Where } from 'payload'

import { corrected, hiddenByTorre } from '@/lib/game-data/correction'
import { isGuideSlug } from '@/lib/guides/slug'
import type { Checklist, Media, QuestGuide } from '@/payload-types'

import { torreLevel } from '@/lib/derive/weights'
import { SITE_LOCALE } from '@/lib/site/locale'
import { LINKED_PAGES } from '@/lib/site/linked-pages'
import { readAccess, VISITOR, type PreviewOptions } from '@/lib/site/read-access'

import { compactChecklistData } from './compact'
import { checklistDetails, type ChecklistDetails, type DetailsQuest } from './details'
import { stepsWithGuideNeeds } from './guide-needs'
import type { ChecklistDoc, ChecklistTeaserDoc } from './list'
import { quotedNames, type MentionTarget } from './mentions'
import { readGuideNeeds } from './read-guide-needs'
import { relationId, shown } from './relations'
import { soulPlace, soulsView, type SoulsReadData, type SoulView } from './souls'
import {
  OBJECTIVE_REFERENCE,
  stopQuestIds,
  type ChecklistData,
  type ChecklistName,
  type ObjectiveNames,
  type QuestNode,
} from './page'

const ids = (values: unknown[]) => [
  ...new Set(
    values.flatMap((value) => {
      const id = relationId(value)
      return id === null ? [] : [id]
    }),
  ),
]

const NAME_COLLECTIONS = { npc: 'npcs', item: 'items', monster: 'monsters' } as const

type ObjectiveOf<Q extends Pick<DetailsQuest, 'stages'>> = NonNullable<
  NonNullable<Q['stages']>[number]['objectives']
>[number]

/** Los objetivos de unas misiones, aplanados en el orden de sus etapas. */
const objectivesOf = <Q extends Pick<DetailsQuest, 'stages'>>(quests: Q[]): ObjectiveOf<Q>[] =>
  quests.flatMap((quest) =>
    (quest.stages ?? []).flatMap((stage) => (stage.objectives ?? []) as ObjectiveOf<Q>[]),
  )

/**
 * Los nombres de lo que los objetivos de unas misiones nombran por ID ({npc,2351}): los PNJ
 * que dan alguna de esas misiones y, lo que falte, de los PNJ, objetos y monstruos guardados.
 */
async function readObjectiveNames(
  payload: Payload,
  quests: Pick<DetailsQuest, 'startPositions' | 'stages'>[],
): Promise<ObjectiveNames> {
  const names: ObjectiveNames = { npc: {}, item: {}, monster: {} }
  for (const quest of quests) {
    for (const start of quest.startPositions ?? []) {
      if (start.npcId != null && start.npcName) names.npc[start.npcId] = start.npcName
    }
  }
  const wanted = { npc: new Set<number>(), item: new Set<number>(), monster: new Set<number>() }
  for (const objective of objectivesOf(quests)) {
    for (const [, kind, id] of (objective.text ?? '').matchAll(OBJECTIVE_REFERENCE)) {
      const key = kind as keyof ObjectiveNames
      if (!(Number(id) in names[key])) wanted[key].add(Number(id))
    }
  }
  await Promise.all(
    (Object.keys(wanted) as (keyof ObjectiveNames)[]).map(async (kind) => {
      if (!wanted[kind].size) return
      const { docs } = await payload.find({
        collection: NAME_COLLECTIONS[kind],
        where: { dofusId: { in: [...wanted[kind]] } },
        select: { dofusId: true, name: true, correction: true },
        depth: 0,
        pagination: false,
        ...VISITOR,
      })
      // El nombre que Torre corrigió gana al de DofusDB.
      for (const doc of docs) names[kind][doc.dofusId] = corrected(doc).name
    }),
  )
  return names
}

/**
 * El nombre de cada subzona donde está algún objetivo de unas misiones, por su ID de DofusDB, en
 * el idioma del sitio. Las subzonas solo cambian con `pnpm data:quests`, fuera del servidor: como
 * las misiones, se ven al caducar la caché de los detalles (DATA_CACHE_REVALIDATE).
 */
async function readSubareaNames(
  payload: Payload,
  quests: Pick<DetailsQuest, 'stages'>[],
): Promise<Record<number, string>> {
  const wanted = [
    ...new Set(
      objectivesOf(quests).flatMap((objective) =>
        objective.subAreaId == null ? [] : [objective.subAreaId],
      ),
    ),
  ]
  if (!wanted.length) return {}
  const { docs } = await payload.find({
    collection: 'subareas',
    where: { dofusId: { in: wanted } },
    select: { dofusId: true, name: true },
    locale: SITE_LOCALE,
    depth: 0,
    pagination: false,
    ...VISITOR,
  })
  return Object.fromEntries(docs.map((doc) => [doc.dofusId, doc.name]))
}

/** El slug de cada documento por el ID de lo que enlaza en un campo. */
function slugsBy<T extends { slug: string }>(docs: T[], field: keyof T): Record<number, string> {
  return Object.fromEntries(
    docs.flatMap((doc) => {
      const id = relationId(doc[field])
      return id === null ? [] : [[id, doc.slug]]
    }),
  )
}

type Named = { id: number; name?: string | null; correction?: { name?: string | null } | null }

/**
 * Las guías de misión que enlazan los tramos, por id, con su slug: como las ve un visitante,
 * también en la vista previa (una guía sin publicar no se enlaza).
 */
async function readSegmentGuides(
  payload: Payload,
  steps: NonNullable<Checklist['steps']>,
): Promise<Map<number, string>> {
  const guideIds = ids(
    steps.flatMap((step) => (step.segments ?? []).map((segment) => segment.guide)),
  )
  if (guideIds.length === 0) return new Map()
  const { docs } = await payload.find({
    collection: 'quest-guides',
    where: { id: { in: guideIds } },
    select: { slug: true },
    depth: 0,
    pagination: false,
    ...VISITOR,
  })
  return new Map(docs.map((doc) => [doc.id, doc.slug]))
}

/** La checklist con la guía de cada tramo poblada solo si un visitante la ve; si no, su id. */
function withSegmentGuides(checklist: Checklist, slugs: Map<number, string>): Checklist {
  if (!checklist.steps) return checklist
  return {
    ...checklist,
    steps: checklist.steps.map((step) => ({
      ...step,
      ...(step.segments && {
        segments: step.segments.map((segment) => {
          const id = relationId(segment.guide)
          if (id === null) return segment
          const slug = slugs.get(id)
          return { ...segment, guide: slug ? ({ id, slug } as QuestGuide) : id }
        }),
      }),
    })),
  }
}

/** Los nombres citados y, de los logros que nombran los prerrequisitos, su icono. */
interface Mentions {
  mentions: Record<string, MentionTarget>
  achievementIcons: Record<string, Media>
}

/**
 * Lo que es cada nombre citado en el texto de los pasos y de los prerrequisitos
 * (src/lib/checklists/mentions.ts): las misiones y los logros con ese nombre, el del juego o el
 * que corrigió Torre, y por cada tipo el slug de su página publicada (null si no tiene, o si
 * varios con ese nombre tienen una distinta). Lo que Torre ocultó no cuenta. De los logros de
 * `iconNames` (los que citan los prerrequisitos) trae también su icono, con el de Torre encima.
 */
async function readMentions(
  payload: Payload,
  texts: string[],
  iconNames: Set<string>,
): Promise<Mentions> {
  const names = quotedNames(texts)
  if (names.length === 0) return { mentions: {}, achievementIcons: {} }
  const quoted = new Set(names)
  const where: Where = {
    or: [{ name: { in: names } }, { 'correction.name': { in: names } }],
  }
  const find = { where, depth: 0, pagination: false, ...VISITOR } as const
  const [quests, achievements] = await Promise.all([
    payload.find({ collection: 'quests', select: { name: true, correction: true }, ...find }),
    payload.find({ collection: 'achievements', select: { name: true, correction: true }, ...find }),
  ])
  // Nombre citado → los IDs que lo llevan.
  const byName = (docs: Named[]) => {
    const found = new Map<string, number[]>()
    for (const doc of docs) {
      if (hiddenByTorre(doc)) continue
      for (const name of new Set([doc.name?.trim(), doc.correction?.name?.trim()])) {
        if (name && quoted.has(name)) found.set(name, [...(found.get(name) ?? []), doc.id])
      }
    }
    return found
  }
  const questNames = byName(quests.docs)
  const achievementNames = byName(achievements.docs)
  const all = (found: Map<string, number[]>) => [...new Set([...found.values()].flat())]
  const questIds = all(questNames)
  const achievementIds = all(achievementNames)

  // El primer logro con cada nombre que cita un prerrequisito: el que da su icono.
  const iconOf = new Map(
    [...achievementNames].flatMap(([name, found]) =>
      iconNames.has(name) ? [[found[0]!, name] as const] : [],
    ),
  )

  const [guides, pages, withIcons] = await Promise.all([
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
    achievementIds.length
      ? payload.find({
          collection: 'achievement-pages',
          where: { achievement: { in: achievementIds }, state: { equals: 'published' } },
          select: { slug: true, achievement: true },
          depth: 0,
          pagination: false,
          ...VISITOR,
        })
      : { docs: [] },
    iconOf.size
      ? payload.find({
          collection: 'achievements',
          where: { id: { in: [...iconOf.keys()] } },
          select: { icon: true, correction: true },
          depth: 1,
          pagination: false,
          ...VISITOR,
        })
      : { docs: [] },
  ])
  const achievementIcons: Record<string, Media> = {}
  for (const doc of withIcons.docs) {
    const icon = shown(doc)?.icon
    const name = iconOf.get(doc.id)
    if (name && icon && typeof icon === 'object') achievementIcons[name] = icon
  }
  const guideOf = slugsBy(guides.docs, 'quest')
  const pageOf = slugsBy(pages.docs, 'achievement')
  const slugOf = (ids: number[], pagesBy: Record<number, string>) => {
    const slugs = new Set(ids.flatMap((id) => (pagesBy[id] ? [pagesBy[id]] : [])))
    return slugs.size === 1 ? [...slugs][0] : null
  }

  const mentions: Record<string, MentionTarget> = {}
  for (const name of names) {
    const quest = questNames.get(name)
    const achievement = achievementNames.get(name)
    if (!quest && !achievement) continue
    mentions[name] = {
      ...(quest && { quest: slugOf(quest, guideOf) }),
      ...(achievement && { achievement: slugOf(achievement, pageOf) }),
    }
  }
  return { mentions, achievementIcons }
}

/**
 * Las misiones de la checklist con lo que el progreso necesita (sus objetivos, su criterio de
 * inicio y lo que piden terminado), y las que estas piden, de dentro o de fuera de la
 * checklist, hasta el final de la cadena. Por ID de Payload; lo que piden, por ID de DofusDB.
 *
 * Solo se leen esas misiones, por ID: las de la checklist y, si alguna pide una de fuera, una
 * consulta por nivel de la cadena con lo que pide cada una (el ID, el de DofusDB y sus
 * prerrequisitos). Antes se leía la tabla entera (casi 2.000 filas) para seguirla en memoria.
 * La página lo guarda en su caché (cache.ts).
 */
export async function readQuestGraph(
  payload: Payload,
  questIds: number[],
): Promise<Record<number, QuestNode>> {
  const { docs } = await payload.find({
    collection: 'quests',
    where: { id: { in: questIds } },
    select: {
      dofusId: true,
      levelMin: true,
      startCriterion: true,
      prerequisites: true,
      stages: { objectives: { dofusId: true } },
    },
    depth: 0,
    pagination: false,
    ...VISITOR,
  })
  const found = new Map<number, { node: Omit<QuestNode, 'prerequisites'>; needs: number[] }>()
  for (const doc of docs) {
    found.set(doc.id, {
      node: {
        dofusId: doc.dofusId,
        levelMin: doc.levelMin ?? null,
        startCriterion: doc.startCriterion ?? null,
        objectives: (doc.stages ?? []).flatMap((stage) =>
          (stage.objectives ?? []).map((objective) => objective.dofusId),
        ),
      },
      needs: ids(doc.prerequisites ?? []),
    })
  }
  // Lo que piden las de fuera de la checklist, nivel a nivel y solo por ID: nunca la tabla
  // entera de misiones, que son miles de filas en cada fallo de la caché. Una consulta por
  // nivel de la cadena; cada misión se pide una sola vez.
  let frontier = [...new Set([...found.values()].flatMap(({ needs }) => needs))].filter(
    (id) => !found.has(id),
  )
  while (frontier.length) {
    const level = await payload.find({
      collection: 'quests',
      where: { id: { in: frontier } },
      select: { dofusId: true, prerequisites: true },
      depth: 0,
      pagination: false,
      ...VISITOR,
    })
    for (const doc of level.docs) {
      found.set(doc.id, {
        node: { dofusId: doc.dofusId, levelMin: null, startCriterion: null, objectives: [] },
        needs: ids(doc.prerequisites ?? []),
      })
    }
    // Un ID que no existe no vuelve a la lista: solo salen de misiones leídas.
    frontier = [
      ...new Set(
        level.docs.flatMap((doc) => found.get(doc.id)!.needs).filter((id) => !found.has(id)),
      ),
    ]
  }
  return Object.fromEntries(
    [...found].map(([id, { node, needs }]) => [
      id,
      {
        ...node,
        prerequisites: needs.flatMap((need) => {
          const dofusId = found.get(need)?.node.dofusId
          return dofusId === undefined ? [] : [dofusId]
        }),
      },
    ]),
  )
}

/** Todas las checklists con su nombre y su id antiguo: «Hecha en la checklist del Dofus X». */
async function readChecklistNames(payload: Payload): Promise<ChecklistName[]> {
  const { docs } = await payload.find({
    collection: 'checklists',
    select: { name: true, legacy: { prefix: true } },
    depth: 0,
    pagination: false,
    ...VISITOR,
  })
  return docs.map((doc) => ({
    id: doc.id,
    name: doc.name,
    legacyId: doc.legacy?.prefix?.replace(/:$/, '') || null,
  }))
}

/**
 * La checklist de un slug, como la ve quien pide: un visitante, la publicada (también la En
 * preparación: la página decide); un usuario del panel con preview, el último borrador. Null
 * si no hay ninguna.
 */
async function findChecklist(
  payload: Payload,
  slug: string,
  preview: PreviewOptions['preview'],
  depth: number,
  populate: Record<string, Record<string, true>>,
): Promise<Checklist | null> {
  if (!isGuideSlug(slug)) return null
  const where: Where = { slug: { equals: slug } }
  const { docs } = await payload.find({
    collection: 'checklists',
    where,
    depth,
    populate,
    limit: 1,
    pagination: false,
    ...readAccess(preview),
  })
  return (docs[0] as Checklist | undefined) ?? null
}

/**
 * La checklist de un slug con lo que enseña su página: sus misiones (nombre y nivel), los
 * objetos de Necesitarás, el nombre de sus logros (para enlazarlo en el texto), figuras, jefes
 * e imágenes, la guía de su Dofus con el huevo, y los slugs de las guías de misión y las
 * páginas de logro publicadas que enlaza. Solo con lo que pinta la página (compact.ts): la
 * caché de Next no guarda nada de más de 2 MB.
 */
export async function readChecklist(
  payload: Payload,
  slug: string,
  { preview }: PreviewOptions = {},
): Promise<Omit<ChecklistData, 'siteUrl'> | null> {
  const checklist = await findChecklist(payload, slug, preview, 3, {
    // Las páginas que enlazan sus textos y la guía de un tramo: lo de su enlace.
    ...LINKED_PAGES,
    quests: { dofusId: true, name: true, levelMin: true },
    // Con la corrección de Torre de cada dato del juego (src/lib/game-data/correction.ts).
    items: { dofusId: true, name: true, image: true, correction: true },
    achievements: { name: true },
    npcs: { name: true, renderRight: true, correction: true },
    monsters: { dofusId: true, name: true, image: true, correction: true },
    'dofus-guides': { name: true, slug: true, state: true, color: true, dofus: true, egg: true },
  })
  if (!checklist) return null
  // Una checklist de almas (el Ocre) no tiene pasos: sus almas salen de su misión.
  if (checklist.kind === 'souls') {
    return compactChecklistData({
      checklist,
      questGuides: {},
      torreLevels: {},
      questGraph: {},
      checklists: [],
      achievementPages: {},
      mentions: {},
      stopQuests: {},
      names: { npc: {}, item: {}, monster: {} },
      souls: await readSouls(payload, checklist),
    })
  }

  const steps = checklist.steps ?? []
  const questIds = ids(steps.flatMap((step) => (step.quests ?? []).map((row) => row.quest)))
  const achievementIds = ids(
    steps.flatMap((step) => (step.achievements ?? []).map((row) => row.achievement)),
  )
  // Las misiones donde para algún paso, también las de «más paradas»: llevan ruta.
  const stopIds = ids(stopQuestIds(steps))

  const prerequisiteTexts = (checklist.prerequisites?.groups ?? []).flatMap((group) =>
    (group.rows ?? []).map((row) => row.text),
  )
  const stepTexts = steps.flatMap((step) =>
    (step.segments ?? []).map((segment) => segment.text ?? ''),
  )

  const [
    guides,
    pages,
    stops,
    questGraph,
    checklists,
    mentions,
    segmentGuides,
    captures,
    guideNeeds,
  ] = await Promise.all([
    questIds.length
      ? payload.find({
          collection: 'quest-guides',
          where: { quest: { in: questIds } },
          select: { slug: true, quest: true, summary: { prerequisites: true } },
          depth: 0,
          pagination: false,
          ...VISITOR,
        })
      : { docs: [] },
    achievementIds.length
      ? payload.find({
          collection: 'achievement-pages',
          // Una página En preparación no tiene página: no se enlaza.
          where: { achievement: { in: achievementIds }, state: { equals: 'published' } },
          select: { slug: true, achievement: true },
          depth: 0,
          pagination: false,
          ...VISITOR,
        })
      : { docs: [] },
    stopIds.length
      ? payload.find({
          collection: 'quests',
          where: { id: { in: stopIds } },
          select: { stages: true, startPositions: true },
          depth: 0,
          pagination: false,
          ...VISITOR,
        })
      : { docs: [] },
    readQuestGraph(payload, questIds),
    readChecklistNames(payload),
    readMentions(
      payload,
      [...stepTexts, ...prerequisiteTexts],
      new Set(quotedNames(prerequisiteTexts)),
    ),
    readSegmentGuides(payload, steps),
    readCaptures(payload, steps),
    // Con el interruptor apagado, sus filas guardadas son todavía la lista entera.
    checklist.needsFromGuides === false ? new Map() : readGuideNeeds(payload, questIds),
  ])
  const linked = withSegmentGuides(checklist, segmentGuides)

  return compactChecklistData({
    checklist: { ...linked, steps: stepsWithGuideNeeds(linked.steps ?? [], guideNeeds) },
    questGuides: slugsBy(guides.docs, 'quest'),
    torreLevels: Object.fromEntries(
      guides.docs.flatMap((guide) => {
        const quest = relationId(guide.quest)
        const level = torreLevel(guide.summary?.prerequisites)
        return quest !== null && level ? [[quest, level]] : []
      }),
    ),
    questGraph,
    checklists,
    achievementPages: slugsBy(pages.docs, 'achievement'),
    ...mentions,
    ...(captures && { captures }),
    stopQuests: Object.fromEntries(stops.docs.map((doc) => [doc.id, { stages: doc.stages }])),
    names: await readObjectiveNames(payload, stops.docs),
  })
}

/**
 * Lo que pinta una checklist de almas (src/lib/checklists/souls.ts): las etapas de su misión, los
 * monstruos de sus almas con su imagen, sus subzonas y las mazmorras de sus jefes. Datos del
 * juego, que lee cualquiera. Con `only`, solo esos monstruos, por su ID de DofusDB.
 */
async function readSouls(
  payload: Payload,
  checklist: Checklist,
  only?: Set<number>,
): Promise<SoulsReadData> {
  const questId = relationId(checklist.soulsQuest)
  const quest =
    questId === null
      ? null
      : await payload.findByID({
          collection: 'quests',
          id: questId,
          depth: 0,
          select: { stages: true },
          // Solo la que no existe es null: un fallo de la base no se guarda en caché como sin almas.
          disableErrors: true,
          ...VISITOR,
        })
  const stages = quest?.stages ?? []
  const monsterIds = [
    ...new Set(
      stages.flatMap((stage) =>
        (stage.objectives ?? []).flatMap((objective) =>
          objective.kind === 'bring' && objective.monsterId != null ? [objective.monsterId] : [],
        ),
      ),
    ),
  ].filter((id) => !only || only.has(id))
  if (!monsterIds.length) return { stages, monsters: {}, subareas: {}, dungeons: [] }
  const { docs: monsters } = await payload.find({
    collection: 'monsters',
    where: { dofusId: { in: monsterIds } },
    select: {
      dofusId: true,
      name: true,
      image: true,
      levels: true,
      boss: true,
      archmonster: true,
      subAreaId: true,
      correction: true,
    },
    depth: 1,
    pagination: false,
    ...VISITOR,
  })
  const subAreaIds = [
    ...new Set(monsters.flatMap((m) => (m.subAreaId == null ? [] : [m.subAreaId]))),
  ]
  const [subareas, dungeons] = await Promise.all([
    subAreaIds.length
      ? payload.find({
          collection: 'subareas',
          where: { dofusId: { in: subAreaIds } },
          select: { dofusId: true, name: true, areaName: true },
          depth: 0,
          pagination: false,
          ...VISITOR,
        })
      : { docs: [] },
    monsters.length
      ? payload.find({
          collection: 'dungeons',
          where: { bosses: { in: monsters.map((m) => m.id) } },
          select: { name: true, level: true, bosses: true, correction: true },
          depth: 0,
          pagination: false,
          ...VISITOR,
        })
      : { docs: [] },
  ])
  const dofusIdOf = new Map(monsters.map((m) => [m.id, m.dofusId]))
  return {
    stages,
    monsters: Object.fromEntries(monsters.map((m) => [m.dofusId, m])),
    subareas: Object.fromEntries(subareas.docs.map((sub) => [sub.dofusId, sub])),
    // Con la corrección de Torre; una mazmorra que ocultó no cuenta.
    dungeons: dungeons.docs.flatMap((found) => {
      if (hiddenByTorre(found)) return []
      const dungeon = corrected(found)
      return [
        {
          name: dungeon.name,
          level: dungeon.level ?? null,
          bosses: (dungeon.bosses ?? []).flatMap((boss) => {
            const id = dofusIdOf.get(relationId(boss) ?? -1)
            return id === undefined ? [] : [id]
          }),
        },
      ]
    }),
  }
}

/**
 * Las almas que se capturan en los pasos, como las cuenta la checklist del Ocre: las que pide su
 * misión y Torre no ocultó, con el nivel que esa lista les da. Undefined si ningún paso captura
 * nada o no hay checklist de almas publicada.
 */
async function readCaptures(
  payload: Payload,
  steps: NonNullable<Checklist['steps']>,
): Promise<ChecklistData['captures']> {
  const wanted = new Set(
    steps.flatMap((step) =>
      (step.captures ?? []).flatMap((monster) =>
        typeof monster === 'object' ? [monster.dofusId] : [],
      ),
    ),
  )
  if (!wanted.size) return undefined
  const ocre = await readOcre(payload, { only: wanted })
  if (!ocre) return undefined
  const { checklist, souls } = ocre
  return {
    name: checklist.name,
    ...(checklist.state === 'published' && { href: `/${checklist.slug}` }),
    levels: Object.fromEntries(souls.map((soul) => [soul.id, soul.level])),
  }
}

/**
 * La checklist de almas (la primera) y sus almas; con `only`, solo las de esos monstruos, y con
 * `published`, la primera que esté Publicada.
 */
async function readOcre(
  payload: Payload,
  { only, published = false }: { only?: Set<number>; published?: boolean } = {},
) {
  const { docs } = await payload.find({
    collection: 'checklists',
    where: { kind: { equals: 'souls' }, ...(published && { state: { equals: 'published' } }) },
    sort: 'order',
    depth: 1,
    populate: { monsters: { dofusId: true } },
    limit: 1,
    pagination: false,
    ...VISITOR,
  })
  const checklist = docs[0] as Checklist | undefined
  if (!checklist) return null
  const data = await readSouls(payload, checklist, only)
  return { checklist, souls: soulsView({ checklist, siteUrl: '', ...data }).souls }
}

/**
 * Los ids de DofusDB de las almas de esa checklist, en su orden y sin las que Torre ocultó: las que
 * se pueden cambiar con otros (src/lib/trades/). Ninguna mientras no esté Publicada.
 */
export async function readSoulIds(payload: Payload): Promise<number[]> {
  const ocre = await readOcre(payload, { published: true })
  return ocre ? ocre.souls.map((soul) => soul.id) : []
}

/** Lo que enseña de cada una la página de los intercambios, que no tiene la lista del Ocre delante. */
export type TradeSoulView = Pick<SoulView, 'id' | 'name' | 'level' | 'stage'> & {
  /** Su mazmorra o su zona. */
  place: string
  image: string | null
}

/** La checklist de almas publicada, para esa página: su dirección (sin ella, no hay) y sus almas. */
export async function readTradeCatalog(
  payload: Payload,
): Promise<{ href?: string; souls: TradeSoulView[] }> {
  const ocre = await readOcre(payload, { published: true })
  if (!ocre) return { souls: [] }
  const souls = ocre.souls.map((soul) => ({
    id: soul.id,
    name: soul.name,
    place: soulPlace(soul) ?? '',
    level: soul.level,
    stage: soul.stage,
    // Se ve pequeña: vale el ancho más estrecho.
    image: soul.image?.srcSet?.[0]?.src ?? soul.image?.src ?? null,
  }))
  return { href: `/${ocre.checklist.slug}`, souls }
}

/**
 * Los detalles de las misiones de una checklist (src/lib/checklists/details.ts), con la misma
 * visibilidad que su página. Null si no hay checklist.
 */
export async function readChecklistDetails(
  payload: Payload,
  slug: string,
  { preview }: PreviewOptions = {},
): Promise<ChecklistDetails | null> {
  const checklist = await findChecklist(payload, slug, preview, 0, {})
  if (!checklist) return null
  const questIds = ids(
    (checklist.steps ?? []).flatMap((step) => (step.quests ?? []).map((row) => row.quest)),
  )
  const { docs } = questIds.length
    ? await payload.find({
        collection: 'quests',
        where: { id: { in: questIds } },
        select: { dofusId: true, startPositions: true, stages: true },
        depth: 0,
        pagination: false,
        ...VISITOR,
      })
    : { docs: [] }
  const quests = docs as DetailsQuest[]
  // Solo las misiones donde para algún paso tienen ruta en la página: solo sus subzonas.
  const stopIds = new Set(ids(stopQuestIds(checklist.steps ?? [])))
  const routed = (docs as (DetailsQuest & { id: number })[]).filter((quest) =>
    stopIds.has(quest.id),
  )
  const [names, subareas] = await Promise.all([
    readObjectiveNames(payload, quests),
    readSubareaNames(payload, routed),
  ])
  return checklistDetails(quests, names, subareas)
}

type GuideArt = { color?: string | null; dofus?: unknown; egg?: unknown }

/** El global del índice /checklists, como un visitante: la tarjeta «???» con su arte. */
export async function readChecklistTeaser(payload: Payload): Promise<ChecklistTeaserDoc> {
  return (await payload.findGlobal({
    slug: 'checklists-index',
    depth: 1,
    overrideAccess: false,
    select: { teaser: true },
  })) as ChecklistTeaserDoc
}

type CardImages = { scene?: unknown; npc?: unknown }
const CARD_IMAGES = ['scene', 'npc'] as const

/** Las imágenes de las tarjetas (escena y PNJ) de todas las checklists, por su ID en Media. */
async function readCardMedia(payload: Payload, docs: { card?: CardImages | null }[]) {
  const ids = [
    ...new Set(docs.flatMap((doc) => CARD_IMAGES.map((name) => relationId(doc.card?.[name])))),
  ].filter((id): id is number => id !== null)
  if (!ids.length) return new Map<number, Media>()
  const { docs: found } = await payload.find({
    collection: 'media',
    where: { id: { in: ids } },
    depth: 0,
    pagination: false,
    overrideAccess: false,
  })
  return new Map(found.map((doc) => [doc.id, doc]))
}

/** La tarjeta con cada imagen leída en su sitio; una que no esté se queda fuera. */
function withCardMedia<T extends CardImages>(card: T, media: Map<number, Media>): T {
  const next: Record<string, unknown> = { ...card }
  for (const name of CARD_IMAGES) {
    if (card[name] == null) continue
    const id = relationId(card[name])
    const found = id === null ? undefined : media.get(id)
    if (found) next[name] = found
    else delete next[name]
  }
  return next as T
}

/**
 * Todas las checklists publicadas, en el orden de Torre, con el huevo y el color de la guía
 * de su Dofus, para el índice, el menú, el pie y la portada. Como un visitante: lo publicado
 * (también las En preparación, que enlazan a Squarespace). Sin los pasos, que pesan.
 *
 * El huevo (la imagen del objeto del Dofus, de DofusDB, o la que subió Torre) y el color salen
 * de lo publicado de la guía, y se pide solo eso. Con la guía en borrador, la tarjeta va sin
 * ellos hasta que Torre la publique, que caduca esta lista.
 *
 * La escena y el PNJ de la tarjeta del índice llegan en una sola lectura de Media.
 */
export async function readChecklists(payload: Payload): Promise<ChecklistDoc[]> {
  const { docs } = await payload.find({
    collection: 'checklists',
    sort: ['order', 'name'],
    select: {
      name: true,
      slug: true,
      state: true,
      order: true,
      description: true,
      legacyHref: true,
      dofusGuide: true,
      card: true,
    },
    depth: 0,
    pagination: false,
    ...VISITOR,
  })
  // La guía de su Dofus y las de su corona (el rush): de cada una, su color y su huevo.
  const ids = [
    ...new Set(
      docs
        .flatMap((doc) => [doc.dofusGuide, ...(doc.card?.crown ?? [])].map(relationId))
        .filter((id) => id !== null),
    ),
  ]
  // Las dos lecturas a la vez: esta lista va en el menú de cada página.
  const [media, guides] = await Promise.all([
    readCardMedia(payload, docs),
    ids.length
      ? payload.find({
          collection: 'dofus-guides',
          where: { id: { in: ids } },
          select: { color: true, dofus: true, egg: true },
          populate: { items: { image: true, correction: true } },
          depth: 2,
          pagination: false,
          ...VISITOR,
        })
      : null,
  ])
  const art = new Map<number, GuideArt>()
  for (const guide of guides?.docs ?? []) {
    art.set(guide.id, {
      color: guide.color ?? null,
      dofus: guide.dofus ?? null,
      egg: guide.egg ?? null,
    })
  }
  return docs.map((doc) => {
    const id = relationId(doc.dofusGuide)
    const crown = (doc.card?.crown ?? []).flatMap((relation) => {
      const found = art.get(relationId(relation) ?? -1)
      return found ? [found] : []
    })
    return {
      ...doc,
      ...(doc.card && {
        card: { ...withCardMedia(doc.card, media), ...(crown.length > 0 && { crown }) },
      }),
      dofusGuide: id === null ? null : (art.get(id) ?? null),
    } as ChecklistDoc
  })
}
