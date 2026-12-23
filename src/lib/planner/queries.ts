// Lo que el planificador de Dofus (PREM-10) necesita del servidor: los Dofus publicados, sus
// misiones con lo que piden antes y sus mazmorras. Una lectura para todos, en caché; solo la
// sirve GET /api/planificador (http.ts) a quien tiene Premium. Todo como un visitante (lo publicado, con
// lo que Torre corrigió u ocultó).
import { unstable_cache } from 'next/cache'
import type { Payload } from 'payload'

import { ACHIEVEMENT_PAGES_TAG } from '@/lib/achievements/cache'
import { dungeonPicks, guideItemNeeds, noteLabels, type GuideRef } from '@/lib/achievements/page'
import { readNoteItems, readSharedQuests } from '@/lib/achievements/queries'
import { DOFUS_GUIDES_REVALIDATE, DOFUS_GUIDES_TAG } from '@/lib/dofus-guides/cache'
import { dungeonNeedEntries, type DofusGuideDoc } from '@/lib/dofus-guides/page'
import { readDofusList, readDofusQuestRows } from '@/lib/dofus-guides/queries'
import { corrected, hiddenByTorre } from '@/lib/game-data/correction'
import { GUIDE_PAGES_TAG } from '@/lib/guides/cache'
import { dungeonChooser } from '@/lib/guides/dungeons'
import { chooseDungeonBosses } from '@/lib/guides/dungeon-bosses'
import { isDungeonNote, needKey, noteLines } from '@/lib/guides/need-notes'
import { mediaImageAsset } from '@/lib/media/image-asset'
import type { ImageAsset } from '@/components/ui/types'
import type { Quest } from '@/payload-types'

import type {
  PlannerData,
  PlannerDofusDungeon,
  PlannerDungeon,
  PlannerItem,
  PlannerQuest,
} from './types'

/** Una cara o un huevo pequeños: sin el original, que solo usa el visor y pesa en el JSON. */
const small = (media: unknown): ImageAsset | null => {
  const asset = mediaImageAsset(media as never)
  if (!asset) return null
  const { original: _original, ...rest } = asset
  return rest
}

const visitor = { draft: false, overrideAccess: false } as const

const relationId = (value: unknown): number | null =>
  typeof value === 'number'
    ? value
    : value && typeof value === 'object' && 'id' in value
      ? (value as { id: number }).id
      : null

const QUEST_FIELDS = {
  dofusId: true,
  name: true,
  levelMin: true,
  correction: true,
  startPositions: true,
  prerequisites: true,
  // Sus objetivos «bring»: los objetos que la misión se queda (la lista de compras).
  stages: true,
} as const

/**
 * Las misiones de las filas y todas las que piden, de dentro o de fuera de los Dofus, hasta
 * el final de la cadena. Una consulta por nivel de la cadena, nunca la tabla entera.
 */
async function readQuests(payload: Payload, dofusIds: number[]) {
  const byId = new Map<number, Quest>()
  const take = (docs: Quest[]) => {
    for (const doc of docs) byId.set(doc.id, doc)
  }
  if (dofusIds.length === 0) return byId
  take(
    (
      await payload.find({
        collection: 'quests',
        where: { dofusId: { in: dofusIds } },
        select: QUEST_FIELDS,
        depth: 0,
        pagination: false,
        ...visitor,
      })
    ).docs as Quest[],
  )
  const seen = new Set<number>()
  let frontier = [...byId.keys()]
  while (frontier.length) {
    for (const id of frontier) seen.add(id)
    const needs = [
      ...new Set(
        frontier.flatMap((id) =>
          (byId.get(id)?.prerequisites ?? []).flatMap((need) => relationId(need) ?? []),
        ),
      ),
    ].filter((id) => !seen.has(id))
    if (needs.length === 0) break
    for (const id of needs) seen.add(id)
    take(
      (
        await payload.find({
          collection: 'quests',
          where: { id: { in: needs } },
          select: QUEST_FIELDS,
          depth: 0,
          pagination: false,
          ...visitor,
        })
      ).docs as Quest[],
    )
    frontier = needs.filter((id) => byId.has(id))
  }
  return byId
}

/**
 * Lo que lee el planificador, como un visitante. Todo en un número fijo de consultas por
 * lote (Dofus, misiones por nivel de cadena, guías, mazmorras, subzonas y PNJ), sin una por
 * misión. Sin caché: la de la ruta es readPlannerData.
 */
export async function buildPlannerData(payload: Payload): Promise<PlannerData> {
  const [list, questRows] = await Promise.all([readDofusList(payload), readDofusQuestRows(payload)])
  const published = list.filter((doc) => doc.state === 'published')
  const rowsOf = (id: number) => questRows.get(id) ?? []

  const quests = await readQuests(payload, [
    ...new Set(published.flatMap((doc) => rowsOf(doc.id).flat())),
  ])
  const dofusIdOf = new Map([...quests].map(([id, doc]) => [id, doc.dofusId]))
  const known = new Set(dofusIdOf.values())

  // Las mazmorras que pide el Necesitarás de cada Dofus, en una sola lectura: las notas que van
  // como mazmorra en su página, agrupadas por entradas (los rangos de nivel seguidos son una).
  const dofusEntries = new Map<number, ReturnType<typeof dungeonNeedEntries>>()
  if (published.length) {
    const { docs } = await payload.find({
      collection: 'dofus-guides',
      where: { id: { in: published.map((doc) => doc.id) } },
      select: { needs: true },
      depth: 0,
      pagination: false,
      ...visitor,
    })
    for (const doc of docs) {
      dofusEntries.set(doc.id, dungeonNeedEntries(doc as unknown as Pick<DofusGuideDoc, 'needs'>))
    }
  }

  // Las guías publicadas de esas misiones, con las notas de Necesitarás que dicen sus mazmorras.
  const guides = quests.size
    ? (
        await payload.find({
          collection: 'quest-guides',
          where: { quest: { in: [...quests.keys()] } },
          select: { slug: true, quest: true, summary: { needs: true } },
          // Los objetos de Necesitarás con su nombre y su icono, como en la página de logro.
          populate: {
            items: { name: true, dofusId: true, superTypeId: true, image: true, correction: true },
            dungeons: { name: true },
            // La misión de la guía solo hace falta por su ID (relationId).
            quests: { dofusId: true },
          },
          depth: 2,
          pagination: false,
          ...visitor,
        })
      ).docs
    : []
  const guideOf = new Map<number, (typeof guides)[number]>()
  for (const guide of guides) {
    const questId = relationId(guide.quest)
    if (questId !== null && !guideOf.has(questId)) guideOf.set(questId, guide)
  }

  // Una misión que explica la guía de otra (el juego las pide juntas) lleva a esa guía. Lo que
  // pide la guía se cuenta una vez, en la suya.
  const shared = await readSharedQuests(payload, [...quests.keys()])
  const slugByQuest = new Map(
    [...guideOf].flatMap(([questId, guide]) => {
      const dofusId = dofusIdOf.get(questId)
      return dofusId === undefined ? [] : [[dofusId, guide.slug] as const]
    }),
  )
  const slugOf = (dofusId: number) => {
    const set = shared.get(dofusId)
    const together = set?.oneGuide ? set.ids : []
    return [dofusId, ...together].flatMap((id) => slugByQuest.get(id) ?? [])[0] ?? null
  }

  // La mazmorra de cada nota, como en la página de logro: la elegida a mano y, si no, la que
  // casa por nombre o por jefe. chooseDungeonBosses solo devuelve el nombre de la que casó, y
  // aquí hace falta su ID: el selector se monta con las mismas mazmorras y las mismas elecciones.
  const labelsOf = (questId: number) =>
    noteLines(guideOf.get(questId)?.summary?.needs?.notes).flatMap(({ note }) =>
      isDungeonNote(note.label) ? [note.label] : [],
    )
  const dofusLabels = [...dofusEntries.values()].flatMap((entries) =>
    entries.flatMap((options) => options.map(({ label }) => label)),
  )
  const labels = [...new Set([...[...quests.keys()].flatMap(labelsOf), ...dofusLabels])]
  const picks = dungeonPicks(
    [...guideOf.values()].map((guide) => ({ needs: guide.summary?.needs })) as never,
  )
  const dungeons: Record<string, PlannerDungeon> = {}
  const dungeonOfLabel = new Map<string, number>()
  if (labels.length) {
    const [raw, bosses] = await Promise.all([
      payload.find({
        collection: 'dungeons',
        select: { name: true, level: true, bosses: true, correction: true },
        populate: { monsters: { name: true, correction: true } },
        depth: 1,
        pagination: false,
        ...visitor,
      }),
      chooseDungeonBosses(payload, labels, { picks }),
    ])
    const all = raw.docs.flatMap((doc) =>
      hiddenByTorre(doc)
        ? []
        : [
            {
              id: doc.id,
              name: corrected(doc).name ?? '',
              level: corrected(doc).level ?? null,
              bosses: (doc.bosses ?? []).flatMap((boss) =>
                typeof boss === 'object' && !hiddenByTorre(boss)
                  ? (corrected(boss).name ?? [])
                  : [],
              ),
              bossList: (doc.bosses ?? []).flatMap((boss) =>
                typeof boss === 'object' && !hiddenByTorre(boss)
                  ? [{ id: boss.id, name: corrected(boss).name ?? null }]
                  : [],
              ),
            },
          ],
    )
    const choose = dungeonChooser(all, (label) => picks.get(needKey(label)))
    for (const label of labels) {
      const choice = choose(label)
      if (choice.how === 'none' || !choice.dungeon) continue
      const { id, name, level } = choice.dungeon
      dungeonOfLabel.set(label, id)
      const boss = small(bosses.get(needKey(label))?.image)
      dungeons[id] = { id, name, boss: dungeons[id]?.boss ?? boss, level }
    }
  }

  const positionOf = (doc: Quest) =>
    doc.startPositions?.find((start) => start.npcId != null) ?? doc.startPositions?.[0]
  const subIds = [
    ...new Set([...quests.values()].flatMap((doc) => positionOf(doc)?.subAreaId ?? [])),
  ]
  const npcIds = [...new Set([...quests.values()].flatMap((doc) => positionOf(doc)?.npcId ?? []))]
  const [subareas, npcs] = await Promise.all([
    subIds.length
      ? payload.find({
          collection: 'subareas',
          where: { dofusId: { in: subIds } },
          select: { dofusId: true, areaName: true },
          depth: 0,
          pagination: false,
          ...visitor,
        })
      : { docs: [] },
    npcIds.length
      ? payload.find({
          collection: 'npcs',
          where: { dofusId: { in: npcIds } },
          select: { dofusId: true, name: true, renderRight: true, correction: true },
          depth: 1,
          pagination: false,
          ...visitor,
        })
      : { docs: [] },
  ])
  const areaOf = new Map(subareas.docs.map((sub) => [sub.dofusId, sub.areaName ?? null]))
  const npcOf = new Map(
    npcs.docs.flatMap((raw) =>
      hiddenByTorre(raw) ? [] : [[raw.dofusId, corrected(raw)] as const],
    ),
  )

  // Lo que pide cada guía de objetos, contado como «Necesitarás en total» de esa guía sola.
  // Las notas que nombran un objeto del catálogo, en una sola lectura para todas las guías.
  const guideRefs = new Map<number, GuideRef>(
    [...guideOf].map(([questId, guide]) => [
      questId,
      { questId, slug: guide.slug, needs: guide.summary?.needs ?? null } as GuideRef,
    ]),
  )
  const noteItems = await readNoteItems(payload, noteLabels([...guideRefs.values()]))
  const items: Record<string, PlannerItem> = {}

  const result: Record<string, PlannerQuest> = {}
  for (const [id, raw] of quests) {
    const doc = corrected(raw)
    const position = positionOf(raw)
    const npc = position?.npcId == null ? undefined : npcOf.get(position.npcId)
    const giver = small(npc?.renderRight)
    // Los objetos que la misión se queda (objetivo «bring»): esos se gastan; el resto de
    // equipables solo hay que tenerlos.
    const brought = new Set(
      (raw.stages ?? []).flatMap((stage) =>
        (stage.objectives ?? []).flatMap((objective) =>
          objective.kind === 'bring' && objective.itemId != null ? [objective.itemId] : [],
        ),
      ),
    )
    const guideRef = guideRefs.get(id)
    const needs = (guideRef ? guideItemNeeds(guideRef, noteItems, brought) : []).map(
      ({ id: itemId, item, quantity, detail, quest, held }) => {
        // Sin el original del visor, que solo pesa en el JSON (como small()).
        const { original: _original, ...icon } = item.icon ?? { original: undefined }
        items[String(itemId)] ??= {
          id: itemId,
          name: item.name,
          icon: item.icon ? (icon as ImageAsset) : null,
          ...(quest && { quest }),
        }
        return {
          item: itemId,
          quantity: quantity ?? null,
          ...(detail && { detail }),
          ...(held && { held: true as const }),
        }
      },
    )
    result[String(raw.dofusId)] = {
      id: raw.dofusId,
      title: doc.name ?? '',
      slug: slugOf(raw.dofusId),
      level: doc.levelMin ?? 0,
      zone: position?.subAreaId == null ? null : (areaOf.get(position.subAreaId) ?? null),
      npc: npc?.name ?? null,
      x: position?.x ?? null,
      y: position?.y ?? null,
      giver,
      prereqs: (raw.prerequisites ?? []).flatMap((need) => {
        const dofusId = dofusIdOf.get(relationId(need) ?? -1)
        return dofusId === undefined ? [] : [dofusId]
      }),
      dungeons: [...new Set(labelsOf(id).flatMap((label) => dungeonOfLabel.get(label) ?? []))],
      needs,
    }
  }

  // Las mazmorras de cada Dofus: una opción sin mazmorra (una llave, «Hacer mazmorras de nivel
  // 200…») no está, ni la entrada que se queda sin opciones; una entrada de una opción no se repite.
  const dungeonsOf = (id: number): PlannerDofusDungeon[] => {
    const seen = new Set<number>()
    return (dofusEntries.get(id) ?? []).flatMap((options) => {
      const matched = options.flatMap(({ label, range }) => {
        const dungeon = dungeonOfLabel.get(label)
        return dungeon === undefined ? [] : [{ dungeon, ...(range && { range }) }]
      })
      if (matched.length === 0) return []
      if (matched.length === 1 && !matched[0]!.range) {
        if (seen.has(matched[0]!.dungeon)) return []
        seen.add(matched[0]!.dungeon)
      }
      return [{ options: matched }]
    })
  }

  return {
    dofus: published.map((doc) => ({
      slug: doc.slug,
      name: doc.name,
      egg: small(doc.egg),
      // Sin las misiones que Torre ocultó; una fila que se queda vacía tampoco sale.
      rows: rowsOf(doc.id)
        .map((row) => row.filter((id) => known.has(id)))
        .filter((row) => row.length > 0),
      dungeons: dungeonsOf(doc.id),
    })),
    quests: result,
    dungeons,
    items,
  }
}

/**
 * Lo mismo que buildPlannerData, en la caché de datos con las etiquetas de las guías de Dofus,
 * de las de misión y de los logros: publicar o cambiar una la caduca (src/collections/
 * revalidate-guides.ts). Lo que cambia fuera del servidor (la importación) se ve tras
 * DOFUS_GUIDES_REVALIDATE segundos.
 */
export const readPlannerData = unstable_cache(
  async () => {
    const [{ getPayload }, { default: config }] = await Promise.all([
      import('payload'),
      import('@payload-config'),
    ])
    return buildPlannerData(await getPayload({ config }))
  },
  ['planner-data'],
  {
    tags: [DOFUS_GUIDES_TAG, GUIDE_PAGES_TAG, ACHIEVEMENT_PAGES_TAG],
    revalidate: DOFUS_GUIDES_REVALIDATE,
  },
)
