// Lleva a checklists la checklist de progresión del nivel 1 al 200
// (docs/research/checklist-progresion-1-200.md): su ficha, sus prerrequisitos, sus tramos y un
// paso por línea, con el texto tal cual. Enlaza por su nombre exacto las misiones, los logros,
// los jefes y el PNJ de cada paso con lo que ya hay de DofusDB en la base, y los Dofus que da con
// su guía; lo que no casa con un único registro se queda como texto y se lista.
// La crea en borrador y En preparación, como las portadas: la publica Torre. Al crearla le pone
// la escena de su tarjeta (una de las que ya están en Media) y la corona de los seis primeros
// Dofus de su camino; después la tarjeta es de Torre. Al repetirla no pisa lo que Torre haya
// cambiado (importSnapshot) y cada paso conserva su stepId por su número.
// Uso: pnpm import:checklist-progresion [--from <archivo.md>] [--apply] [--remote] [--production]
// Sin --apply no escribe nada. Escribe en la base de DATABASE_URL (vacía: la de pnpm db:dev);
// contra una base remota pide --remote, y en producción --production.
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { getPayload, type Payload } from 'payload'

import config from '@payload-config'
import { databaseScriptRefusal } from '@/lib/db/script-guard'
import { corrected } from '@/lib/game-data/correction'

import { loadChecklists } from './checklists/load'
import { parseProgression } from './checklists/progression'
import {
  progressionEntry,
  PROGRESSION_SLUG,
  toProgressionDraft,
} from './checklists/progression-draft'
import { linkProgression, type LinkReport, type NameIndex } from './checklists/progression-links'
import { createHtmlToLexical } from './rich-text'

const USAGE =
  'Uso: pnpm import:checklist-progresion [--from <archivo.md>] [--apply] [--remote] [--production]'
const DEFAULT_FROM = 'docs/research/checklist-progresion-1-200.md'
/** La escena de su tarjeta: una de las zonas que ya subió pnpm import:checklist-cards. */
const CARD_SCENE = 'checklist-zones-torres-de-la-hermandad.jpg'
const CROWN_SIZE = 6

const args = process.argv.slice(2)
const fromIndex = args.indexOf('--from')
const from = fromIndex === -1 ? DEFAULT_FROM : args[fromIndex + 1]
if (!from || from.startsWith('--')) {
  console.error(USAGE)
  process.exit(1)
}
const refusal = databaseScriptRefusal(process.env, args, 'importar la checklist de progresión')
if (refusal) {
  console.error(refusal)
  process.exit(1)
}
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

async function nameIndex(payload: Payload): Promise<NameIndex> {
  const all = async (collection: 'quests' | 'achievements' | 'monsters' | 'npcs') =>
    (
      await payload.find({
        collection,
        pagination: false,
        depth: 0,
        overrideAccess: true,
        select: { dofusId: true, name: true, correction: true },
      })
    ).docs as Named[]
  const [quests, achievements, monsters, npcs] = await Promise.all([
    all('quests'),
    all('achievements'),
    all('monsters'),
    all('npcs'),
  ])
  const monsterIds = new Map(
    (monsters as (Named & { id?: number })[]).map((monster) => [monster.id, monster.dofusId]),
  )
  const { docs: dungeonDocs } = await payload.find({
    collection: 'dungeons',
    pagination: false,
    depth: 0,
    overrideAccess: true,
    select: { name: true, bosses: true, correction: true },
  })
  const dungeons = new Map<string, number[][]>()
  for (const dungeon of dungeonDocs as (Named & { bosses?: unknown[] | null })[]) {
    if (dungeon.correction?.hidden) continue
    const bosses = (dungeon.bosses ?? []).flatMap((boss) => {
      const id = typeof boss === 'object' && boss ? (boss as { id: number }).id : (boss as number)
      const dofusId = monsterIds.get(id)
      return dofusId == null ? [] : [dofusId]
    })
    const name = corrected(dungeon).name?.trim()
    if (name) dungeons.set(name, [...(dungeons.get(name) ?? []), bosses])
  }
  return {
    quests: byName(quests),
    achievements: byName(achievements),
    monsters: byName(monsters),
    npcs: byName(npcs),
    dungeons,
  }
}

function printLinks(report: LinkReport, stepsWithDofus: number, closes: number, partial: number[]) {
  const links = [...report.links.values()]
  const quests = links.flatMap((step) => step.quests)
  const kinds = (kind: string) => quests.filter((row) => row.kind === kind).length
  console.log(
    `Enlazado: ${quests.length} filas de misión (${kinds('mandatory')} obligatorias, ` +
      `${kinds('take')} solo tomarla, ${kinds('optional')} opcionales), ` +
      `${links.reduce((sum, step) => sum + step.achievements.length, 0)} logros, ` +
      `${links.reduce((sum, step) => sum + step.bosses.length, 0)} jefes, ` +
      `${links.filter((step) => step.npc !== null).length} PNJ, ` +
      `${stepsWithDofus} pasos con Dofus y ${closes} pasos que cierran otros.`,
  )
  if (partial.length > 0) {
    console.log(`Cierres a medias (no se marcan como cierre): pasos ${partial.join(', ')}`)
  }
  if (report.unresolved.length === 0) console.log('Sin casar: nada.')
  else {
    console.log(`Sin casar (${report.unresolved.length}, se quedan como texto):`)
    for (const { step, kind, name, reason } of report.unresolved) {
      console.log(
        `  paso ${step}: ${kind} «${name}»${reason === 'varios' ? ' (varios con ese nombre)' : ''}`,
      )
    }
  }
  if (report.textOnly.length > 0) {
    console.log(
      'Misiones que solo van en el texto de este paso (su fila va en el último que las nombra):',
    )
    for (const { step, name, last } of report.textOnly) {
      console.log(`  paso ${step}: «${name}» → paso ${last}`)
    }
  }
  for (const { step, name } of report.deferred) {
    console.log(`Se deja para más tarde, sin fila: paso ${step}, «${name}»`)
  }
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

const markdown = await readFile(path.resolve(from), 'utf8')
const doc = parseProgression(markdown)
console.log(
  `${doc.name}: ${doc.steps.length} pasos en ${doc.steps.filter((s) => s.section).length} tramos.`,
)
for (const paragraph of doc.leftOut)
  console.log(`No va a la checklist (queda en el Markdown): ${paragraph}`)

const payload = await getPayload({ config })
try {
  const htmlToLexical = await createHtmlToLexical(payload.config)
  const report = linkProgression(doc.steps, await nameIndex(payload))
  printLinks(
    report,
    doc.steps.filter((step) => step.dofus.length > 0).length,
    doc.steps.filter((step) => step.closes.length > 0).length,
    doc.steps.flatMap((step) => (step.partialCloses.length ? [step.n] : [])),
  )
  const checklists = [{ entry: progressionEntry(doc), draft: toProgressionDraft(doc, report) }]
  const npcIds = async (dofusId: number) => {
    const { docs } = await payload.find({
      collection: 'npcs',
      where: { dofusId: { equals: dofusId } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    return docs[0]?.id ?? null
  }
  const loaded = await loadChecklists(payload, {
    checklists,
    apply,
    htmlToLexical,
    // Sin «Necesitarás» ni imágenes propias: no hay objetos ni arte que traer.
    ensureItem: async () => null,
    findItem: async () => null,
    artFor: async () => null,
    ensureNpc: npcIds,
    log: (message) => console.log(message),
  })
  for (const { step, kind, name } of loaded.unmatched) {
    console.log(`Sin casar al guardar${step ? `, paso ${step}` : ''}: ${kind} «${name}»`)
  }
  if (apply) await fillCard(payload, doc.steps)
  console.log(
    `${apply ? 'Hecho' : 'En seco (sin --apply)'}: ${loaded.created} creadas, ` +
      `${loaded.updated} actualizadas, ${loaded.unchanged} sin cambios.`,
  )
  for (const { field } of loaded.kept) console.log(`Se respeta lo que cambió Torre: ${field}`)
  await payload.destroy()
} catch (error) {
  console.error('La importación de la checklist de progresión falló:', error)
  await payload.destroy()
  process.exit(1)
}
