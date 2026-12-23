// Lleva a checklists la checklist de progresión del nivel 1 al 200
// (docs/research/checklist-progresion-1-200.md): su ficha, sus tramos y un paso por línea, con
// su texto tal cual. Ancla cada paso a sus misiones de DofusDB (las que nombra, las de su logro,
// las del alineamiento y las de las series de mazmorras), con dónde se para cada una, y le pone
// lo que necesita («Necesitarás») de los objetivos de esas misiones. Enlaza los jefes y el PNJ de
// su texto, y los Dofus que da con su guía. No lleva prerrequisitos.
// Antes de escribir comprueba que ningún paso se queda sin misiones, que toda parada casa con un
// objetivo y que todo «Cierra el N» cierra algo: si no, no escribe nada.
// La crea en borrador y En preparación, como las portadas: la publica Torre. Al crearla le pone
// la escena de su tarjeta (una de las que ya están en Media) y la corona de los seis primeros
// Dofus de su camino; después la tarjeta es de Torre. Al repetirla no pisa lo que Torre haya
// cambiado (importSnapshot) y cada paso conserva su stepId por su clave estable
// (docs/research/checklist-progresion-numeracion.json), aunque se renumere.
// Uso: pnpm import:checklist-progresion [--from <archivo.md>] [--numbering <archivo.json>]
//   [--apply] [--remote] [--production]
// Sin --apply no escribe nada. Escribe en la base de DATABASE_URL (vacía: la de pnpm db:dev);
// contra una base remota pide --remote, y en producción --production.
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { getPayload, type Payload } from 'payload'

import config from '@payload-config'
import { createDofusDbClient } from '@/lib/dofusdb/client'
import { databaseScriptRefusal } from '@/lib/db/script-guard'
import { corrected } from '@/lib/game-data/correction'

import { loadChecklists } from './checklists/load'
import { parseProgression } from './checklists/progression'
import { anchorProgression, type AnchorResult } from './checklists/progression-anchors'
import { progressionProblems, referenceProblems } from './checklists/progression-checks'
import {
  progressionEntry,
  PROGRESSION_SLUG,
  toProgressionDraft,
} from './checklists/progression-draft'
import { gameData, type GameData, type GameDocs } from './checklists/progression-game'
import { linkProgression, type LinkReport, type NameIndex } from './checklists/progression-links'
import { overridesByStep, parseNumbering } from './checklists/progression-numbering'
import { PROGRESSION_STOPS } from './checklists/progression-stops'
import { gameItems } from '@/lib/dofusdb/game-items'
import { createHtmlToLexical } from './rich-text'
import { noticeStalePagesOnExit } from '../stale-pages-notice'

const USAGE =
  'Uso: pnpm import:checklist-progresion [--from <archivo.md>] [--numbering <archivo.json>] [--apply] [--remote] [--production]'
const DEFAULT_FROM = 'docs/research/checklist-progresion-1-200.md'
const DEFAULT_NUMBERING = 'docs/research/checklist-progresion-numeracion.json'
/** La escena de su tarjeta: una de las zonas que ya subió pnpm import:checklist-cards. */
const CARD_SCENE = 'checklist-zones-torres-de-la-hermandad.jpg'
const CROWN_SIZE = 6

const args = process.argv.slice(2)
const option = (name: string, fallback: string) => {
  const at = args.indexOf(name)
  if (at === -1) return fallback
  const value = args[at + 1]
  if (!value || value.startsWith('--')) {
    console.error(USAGE)
    process.exit(1)
  }
  return value
}
const from = option('--from', DEFAULT_FROM)
const numberingFile = option('--numbering', DEFAULT_NUMBERING)
const refusal = databaseScriptRefusal(process.env, args, 'importar la checklist de progresión')
if (refusal) {
  console.error(refusal)
  process.exit(1)
}
noticeStalePagesOnExit()
const apply = args.includes('--apply')

type Named = {
  dofusId?: number | null
  name?: string | null
  correction?: { name?: string | null; hidden?: boolean | null } | null
}

/** Nombre → IDs de DofusDB, con el nombre de DofusDB y el de Torre; lo que Torre ocultó, fuera. */
function byName(docs: Named[]): Map<string, number[]> {
  const index = new Map<string, number[]>()
  for (const doc of docs) {
    if (doc.dofusId == null || doc.correction?.hidden) continue
    const names = new Set([doc.name, corrected(doc).name])
    for (const name of names) {
      const key = name?.trim()
      if (key) index.set(key, [...(index.get(key) ?? []), doc.dofusId])
    }
  }
  return index
}

/** Lo que el anclaje necesita de las colecciones de DofusDB, leído una vez. */
async function readGameDocs(payload: Payload): Promise<GameDocs> {
  // Sin select, la colección entera: con él, Payload devuelve vacías las misiones de cada fila
  // de un logro (una relación de varios dentro de un array).
  const all = async (collection: string, select?: Record<string, true>) =>
    (
      await payload.find({
        collection: collection as 'quests',
        pagination: false,
        depth: 0,
        overrideAccess: true,
        ...(select && { select: { ...select, correction: true } as never }),
      })
    ).docs as never
  const [quests, achievements, monsters, npcs, items, dungeons] = await Promise.all([
    all('quests', {
      dofusId: true,
      name: true,
      startCriterion: true,
      achievement: true,
      stages: true,
      needs: true,
    }),
    all('achievements'),
    all('monsters', { dofusId: true, name: true }),
    all('npcs', { dofusId: true, name: true }),
    all('items', { dofusId: true, name: true, typeId: true, superTypeId: true }),
    all('dungeons', { name: true, bosses: true }),
  ])
  return { quests, achievements, monsters, npcs, items, dungeons }
}

/** Lo que linkProgression casa por nombre: jefes, PNJ y los nombres que no casan. */
function nameIndex(docs: GameDocs, game: GameData): NameIndex {
  const dungeons = new Map<string, number[][]>()
  for (const [name, bosses] of game.dungeons)
    dungeons.set(name, [...(dungeons.get(name) ?? []), bosses])
  return {
    quests: byName(docs.quests),
    achievements: byName(docs.achievements),
    monsters: byName(docs.monsters),
    npcs: byName(docs.npcs),
    dungeons,
  }
}

function printReport(
  links: LinkReport,
  anchors: AnchorResult,
  game: GameData,
  stepsWithDofus: number,
) {
  const steps = [...anchors.steps.values()]
  const rows = steps.flatMap((step) => step.quests)
  const kinds = (kind: string) => rows.filter((row) => row.kind === kind).length
  console.log(
    `Anclado: ${rows.length} filas de misión (${kinds('mandatory')} obligatorias, ` +
      `${kinds('take')} solo tomarla, ${kinds('optional')} opcionales, ` +
      `${rows.filter((row) => row.label).length} genéricas), ` +
      `${steps.reduce((sum, step) => sum + step.stops.length, 0)} paradas, ` +
      `${steps.reduce((sum, step) => sum + step.achievements.length, 0)} logros, ` +
      `${[...links.links.values()].reduce((sum, step) => sum + step.bosses.length, 0)} jefes, ` +
      `${[...links.links.values()].filter((step) => step.npc !== null).length} PNJ y ` +
      `${stepsWithDofus} pasos con Dofus.`,
  )
  const name = (quest: number) => game.quests.get(quest)?.name ?? String(quest)
  for (const { step, series, dungeon } of anchors.report.outOfOrder) {
    console.log(
      `Paso ${step}: ${dungeon} no cuenta aún para «${series}» (la serie pide otra antes).`,
    )
  }
  for (const { step, quest, final } of anchors.report.textOnly) {
    console.log(`Paso ${step}: «${name(quest)}» solo va en el texto; la termina el paso ${final}.`)
  }
  const unresolved = links.unresolved.filter((row) => row.kind !== 'misión o logro')
  if (unresolved.length > 0) {
    console.log(`PNJ y logros sin casar (${unresolved.length}, se quedan como texto):`)
    for (const { step, kind, name: missing } of unresolved)
      console.log(`  paso ${step}: ${kind} «${missing}»`)
  }
}

/** El nombre de cada misión que no comparte nombre con otra: las referencias del texto. */
function uniqueQuestNames(game: GameData): Map<string, number> {
  const seen = new Map<string, number[]>()
  for (const quest of game.quests.values())
    seen.set(quest.name, [...(seen.get(quest.name) ?? []), quest.dofusId])
  return new Map(
    [...seen].flatMap(([name, ids]) => (ids.length === 1 ? [[name, ids[0]] as const] : [])),
  )
}

/** La tarjeta del índice, solo si aún no tiene ninguna: después es de Torre. */
async function fillCard(payload: Payload, steps: { dofus: string[] }[]) {
  const { docs } = await payload.find({
    collection: 'checklists',
    where: { slug: { equals: PROGRESSION_SLUG } },
    limit: 1,
    depth: 0,
    draft: true,
    overrideAccess: true,
  })
  const checklist = docs[0]
  if (!checklist || checklist.card?.scene || checklist.card?.crown?.length) return
  const { docs: scenes } = await payload.find({
    collection: 'media',
    where: { filename: { equals: CARD_SCENE } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const { docs: guides } = await payload.find({
    collection: 'dofus-guides',
    pagination: false,
    depth: 1,
    draft: true,
    overrideAccess: true,
    select: { dofus: true },
  })
  const byDofus = new Map(
    guides.flatMap((guide) =>
      guide.dofus && typeof guide.dofus === 'object' && guide.dofus.name
        ? [[guide.dofus.name.toLowerCase(), guide.id] as const]
        : [],
    ),
  )
  const crown = [
    ...new Set(steps.flatMap((step) => step.dofus.map((name) => byDofus.get(name.toLowerCase())))),
  ]
    .filter((id): id is number => id !== undefined)
    .slice(0, CROWN_SIZE)
  if (!scenes[0]) console.log(`No está la escena ${CARD_SCENE} en Media: la tarjeta va sin escena.`)
  await payload.update({
    collection: 'checklists',
    id: checklist.id,
    data: { card: { ...(scenes[0] && { scene: scenes[0].id }), crown } } as never,
    draft: true,
    depth: 0,
    overrideAccess: true,
  })
  console.log(`Tarjeta: ${scenes[0] ? 'escena y ' : ''}corona de ${crown.length} Dofus.`)
}

/** Lo guardado no puede tener prerrequisitos: si los tiene (Torre los editó), se dice. */
async function storedPrerequisites(payload: Payload): Promise<number> {
  const { docs } = await payload.find({
    collection: 'checklists',
    where: { slug: { equals: PROGRESSION_SLUG } },
    limit: 1,
    depth: 0,
    draft: true,
    overrideAccess: true,
    select: { prerequisites: true },
  })
  const pre = docs[0]?.prerequisites
  return (pre?.groups?.length ?? 0) + (pre?.notes?.length ?? 0) + (pre?.needs?.length ?? 0)
}

const markdown = await readFile(path.resolve(from), 'utf8')
const doc = parseProgression(markdown)
const numbering = parseNumbering(
  await readFile(path.resolve(numberingFile), 'utf8'),
  doc.steps.length,
)
console.log(
  `${doc.name}: ${doc.steps.length} pasos en ${doc.steps.filter((s) => s.section).length} tramos.`,
)
for (const paragraph of doc.leftOut)
  console.log(`No va a la checklist (queda en el Markdown): ${paragraph}`)

const payload = await getPayload({ config })
try {
  const htmlToLexical = await createHtmlToLexical(payload.config)
  const docs = await readGameDocs(payload)
  const game = gameData(docs)
  const links = linkProgression(doc.steps, nameIndex(docs, game))
  const anchors = anchorProgression(doc.steps, game, overridesByStep(PROGRESSION_STOPS, numbering))
  printReport(links, anchors, game, doc.steps.filter((step) => step.dofus.length > 0).length)
  const draft = toProgressionDraft({
    doc,
    links,
    anchors,
    keys: new Map(numbering.map((row) => [row.step, row.key])),
    game,
  })
  const problems = [
    ...progressionProblems(draft, anchors),
    ...referenceProblems(doc.steps, anchors, uniqueQuestNames(game)),
  ]
  if (problems.length > 0) {
    console.error(`La checklist no se importa: ${problems.length} problemas.`)
    for (const problem of problems) console.error(`  ${problem}`)
    await payload.destroy()
    process.exit(1)
  }
  console.log(
    `Necesitarás: ${draft.steps.reduce((sum, step) => sum + step.needs.length, 0)} filas en ` +
      `${draft.steps.filter((step) => step.needs.length > 0).length} pasos.`,
  )

  const log = (message: string) => console.log(message)
  const items = gameItems(payload, { client: createDofusDbClient({ log }), log, dryRun: !apply })
  const npcIds = async (dofusId: number) => {
    const { docs: found } = await payload.find({
      collection: 'npcs',
      where: { dofusId: { equals: dofusId } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    return found[0]?.id ?? null
  }
  const loaded = await loadChecklists(payload, {
    checklists: [{ entry: progressionEntry(doc), draft }],
    apply,
    htmlToLexical,
    ensureItem: items.ensureItem,
    findItem: items.findItem,
    // Sin imágenes propias: no hay arte que traer.
    artFor: async () => null,
    ensureNpc: npcIds,
    log,
  })
  for (const { step, kind, name } of loaded.unmatched) {
    console.log(`Sin casar al guardar${step ? `, paso ${step}` : ''}: ${kind} «${name}»`)
  }
  for (const { step, name } of loaded.labels) {
    console.log(`Necesitarás sin objeto del juego, paso ${step}: «${name}» (va con su texto)`)
  }
  if (apply) await fillCard(payload, doc.steps)
  console.log(
    `${apply ? 'Hecho' : 'En seco (sin --apply)'}: ${loaded.created} creadas, ` +
      `${loaded.updated} actualizadas, ${loaded.unchanged} sin cambios.`,
  )
  for (const { field } of loaded.kept) console.log(`Se respeta lo que cambió Torre: ${field}`)
  if (apply && (await storedPrerequisites(payload)) > 0) {
    console.error(
      'La checklist guardada sigue con prerrequisitos (Torre los editó en el panel): quítalos allí, la ruta no los lleva.',
    )
    await payload.destroy()
    process.exit(1)
  }
  await payload.destroy()
} catch (error) {
  console.error('La importación de la checklist de progresión falló:', error)
  await payload.destroy()
  process.exit(1)
}
