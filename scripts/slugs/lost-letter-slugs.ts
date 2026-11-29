// Los slugs que Squarespace dejó sin «ñ», «ü» o «ç» (doña → doa) y su forma corregida
// (src/lib/redirects/lost-letters.ts). El informe no escribe; con apply cada documento pasa a
// la forma corregida y su dirección vieja sigue llevando a la página:
// - lo publicado se publica con el slug nuevo y el hook de publicar guarda «viejo → nuevo» en
//   redirects (src/collections/slug-redirects.ts), que también acorta las filas que llevaban
//   al viejo, así que nada queda en cadena;
// - lo que nunca se publicó se deja y se lista: una fila «viejo → nuevo» llevaría a una página
//   que aún no existe, y como toda fila cuenta como dirección servida (live-slugs.ts), los
//   enlaces de Torre a la dirección vieja dejarían de ir a Squarespace para dar un 404;
// - con un borrador pendiente cambia el borrador y la dirección se mueve al publicarlo;
// - un metalogro no deja fila: su slug es el ancla de su panel en /metalogros, y
//   MetalogrosIsland acepta el ancla vieja.
import type { Payload } from 'payload'

import { slugProblem } from '@/lib/admin/slug'
import { slugify } from '@/lib/dofusdb/map-quest'
import { lostLetterFix, lostLetterForm, type LostLetter } from '@/lib/redirects/lost-letters'
import { LEGACY_URLS } from '@/lib/redirects/table'

/** Las colecciones con slug público y el campo de su título. */
export const LOST_LETTER_COLLECTIONS = {
  'quest-guides': 'title',
  'achievement-pages': 'name',
  'achievement-groups': 'name',
  'dofus-guides': 'name',
  checklists: 'name',
  pages: 'title',
  'class-pages': 'title',
  'dungeon-pages': 'title',
} as const

type Collection = keyof typeof LOST_LETTER_COLLECTIONS

const COLLECTIONS = Object.keys(LOST_LETTER_COLLECTIONS) as Collection[]

/** Los metalogros no tienen página: su slug es un ancla y no redirige. */
const isAnchor = (collection: Collection) => collection === 'achievement-groups'

/**
 * Cómo está lo que se cambia: publicado (la web lo sirve), con un borrador pendiente encima
 * de lo publicado, o un borrador que nunca se publicó.
 */
export type SlugState = 'published' | 'pending-draft' | 'draft'

export interface LostLetterSlug {
  collection: Collection
  id: number
  title: string
  /** El slug de la última versión, el que se cambia. */
  slug: string
  /** El slug que sirve la web, si es otro (un borrador pendiente lo cambió). */
  liveSlug: string | null
  fixed: string
  letters: LostLetter[]
  state: SlugState
  /** Por qué no se puede cambiar, o null. */
  conflict: string | null
  /** Filas de legacy-urls.json que llevan al slug viejo: tras el cambio serían una cadena. */
  legacyTargets: string[]
}

/** Una palabra del slug que es la forma sin letra de una palabra de otro título. */
export interface LostLetterSuspect {
  collection: Collection
  id: number
  title: string
  slug: string
  /** La palabra del slug y la del título de donde podría salir. */
  token: string
  word: string
}

export interface LostLetterResult {
  found: LostLetterSlug[]
  suspects: LostLetterSuspect[]
  /** Documentos cuyo slug no es slugify(título) por otras razones (elegidos a mano). */
  handPicked: number
  applied: { published: number; drafts: number }
}

interface Doc {
  id: number
  slug?: string | null
  _status?: string | null
  [field: string]: unknown
}

async function readAll(payload: Payload, collection: Collection, draft: boolean) {
  const titleField = LOST_LETTER_COLLECTIONS[collection]
  const { docs } = await payload.find({
    collection,
    pagination: false,
    depth: 0,
    draft,
    sort: 'id',
    select: { slug: true, _status: true, [titleField]: true },
    overrideAccess: true,
  })
  return docs as unknown as Doc[]
}

/** Las filas de la tabla de Squarespace que llevan a /<slug> (o a su ancla, un metalogro). */
function legacyRowsTo(slug: string, collection: Collection): string[] {
  const target = isAnchor(collection)
    ? `/metalogros#${slug.replace(/^metalogro-/, '')}`
    : `/${slug}`
  const sources: string[] = []
  for (const [source, rule] of LEGACY_URLS) {
    if ('to' in rule && rule.to === target) sources.push(source)
  }
  return sources
}

export async function fixLostLetterSlugs(
  payload: Payload,
  options: { apply: boolean; only?: string[] },
): Promise<LostLetterResult> {
  const result: LostLetterResult = {
    found: [],
    suspects: [],
    handPicked: 0,
    applied: { published: 0, drafts: 0 },
  }

  // Todo lo que tiene slug, en su última versión y en lo que sirve la web.
  const latest = new Map<Collection, Doc[]>()
  const live = new Map<Collection, Map<number, Doc>>()
  const taken = new Map<string, string>()
  for (const collection of COLLECTIONS) {
    const docs = await readAll(payload, collection, true)
    const main = await readAll(payload, collection, false)
    latest.set(collection, docs)
    live.set(collection, new Map(main.map((doc) => [doc.id, doc])))
    for (const doc of [...docs, ...main]) {
      if (doc.slug) taken.set(doc.slug, `${collection}#${doc.id}`)
    }
  }
  const { docs: redirectRows } = await payload.find({
    collection: 'redirects',
    pagination: false,
    depth: 0,
    select: { from: true, to: true },
    overrideAccess: true,
  })
  const redirectFrom = new Set(redirectRows.map((row) => row.from))

  // Las palabras con letra perdible de todos los títulos, para los sospechosos.
  const vocabulary = new Map<string, string>()
  for (const collection of COLLECTIONS) {
    const field = LOST_LETTER_COLLECTIONS[collection]
    for (const doc of latest.get(collection) ?? []) {
      const title = typeof doc[field] === 'string' ? (doc[field] as string) : ''
      for (const word of title.split(/[^\p{L}\p{N}]+/u)) {
        const lost = lostLetterForm(slugify(word), word)
        if (lost) vocabulary.set(lost, word.toLocaleLowerCase('es'))
      }
    }
  }

  for (const collection of COLLECTIONS) {
    const field = LOST_LETTER_COLLECTIONS[collection]
    for (const doc of latest.get(collection) ?? []) {
      const title = typeof doc[field] === 'string' ? (doc[field] as string) : ''
      const slug = doc.slug
      if (!slug) continue
      const fix = lostLetterFix(slug, title)
      if (!fix) {
        if (slug !== slugify(title)) {
          result.handPicked += 1
          const token = slug.split('-').find((part) => vocabulary.has(part))
          if (token) {
            result.suspects.push({
              collection,
              id: doc.id,
              title,
              slug,
              token,
              word: vocabulary.get(token) ?? '',
            })
          }
        }
        continue
      }
      const main = live.get(collection)?.get(doc.id)
      const published = main?._status === 'published'
      const state: SlugState =
        doc._status === 'published' ? 'published' : published ? 'pending-draft' : 'draft'
      const liveSlug = published && main?.slug && main.slug !== slug ? main.slug : null
      const owner = taken.get(fix.slug)
      const conflict =
        owner && owner !== `${collection}#${doc.id}`
          ? `${fix.slug} ya es la dirección de ${owner}`
          : redirectFrom.has(fix.slug)
            ? `${fix.slug} ya es el origen de una fila de redirects`
            : slugProblem(fix.slug, isAnchor(collection) ? 'metalogro' : 'page')
      const item: LostLetterSlug = {
        collection,
        id: doc.id,
        title,
        slug,
        liveSlug,
        fixed: fix.slug,
        letters: fix.letters,
        state,
        conflict,
        legacyTargets: legacyRowsTo(slug, collection),
      }
      result.found.push(item)
      if (!options.apply || conflict || state === 'draft') continue
      if (options.only && !options.only.includes(slug)) continue
      await applyFix(payload, item, result)
    }
  }
  return result
}

async function applyFix(payload: Payload, item: LostLetterSlug, result: LostLetterResult) {
  const publish = item.state === 'published'
  await payload.update({
    collection: item.collection,
    id: item.id,
    data: { slug: item.fixed, ...(publish && { _status: 'published' as const }) },
    draft: !publish,
    depth: 0,
    overrideAccess: true,
  })
  if (publish) result.applied.published += 1
  else result.applied.drafts += 1
}

const STATE_TEXT: Record<SlugState, string> = {
  published: 'publicada',
  'pending-draft': 'publicada con borrador pendiente: cambia el borrador',
  draft: 'borrador sin publicar: se deja, corregirlo al publicarlo',
}

/** El informe, una línea por documento. */
export function lostLetterReport(result: LostLetterResult, apply: boolean): string[] {
  const lines: string[] = []
  const byCollection = new Map<Collection, LostLetterSlug[]>()
  for (const item of result.found) {
    byCollection.set(item.collection, [...(byCollection.get(item.collection) ?? []), item])
  }
  lines.push(
    `Slugs con una letra perdida: ${result.found.length}` +
      ` (con conflicto: ${result.found.filter((item) => item.conflict).length}).`,
  )
  for (const [collection, items] of byCollection) {
    lines.push('', `## ${collection}`)
    for (const item of items) {
      lines.push(
        `- ${item.slug} → ${item.fixed} [${item.letters.join(', ')}] «${item.title}»` +
          ` (${STATE_TEXT[item.state]}${item.liveSlug ? `; la web sirve ${item.liveSlug}` : ''})`,
      )
      if (item.conflict) lines.push(`  CONFLICTO: ${item.conflict}`)
      for (const source of item.legacyTargets) {
        lines.push(`  legacy-urls.json: ${source} lleva al slug viejo; cambiar su destino`)
      }
    }
  }
  if (result.suspects.length) {
    lines.push('', '## Sospechosos (revisar a mano: la palabra no está en su propio título)')
    for (const suspect of result.suspects) {
      lines.push(
        `- ${suspect.collection} ${suspect.slug} «${suspect.title}»: «${suspect.token}» podría ser «${suspect.word}»`,
      )
    }
  }
  lines.push(
    '',
    `Slugs elegidos a mano (distintos del título, sin letra perdida): ${result.handPicked}.`,
  )
  if (apply) {
    const { published, drafts } = result.applied
    lines.push(`Guardados: publicados ${published}, borradores pendientes ${drafts}.`)
  } else {
    lines.push(
      'En seco: no se cambió nada. Con --apply se cambian los publicados sin conflicto; los borradores sin publicar se dejan.',
    )
  }
  return lines
}
