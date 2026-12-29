// El índice de las guías de Dofus (DESIGN.md, Dofus guides index): cada Dofus en el orden de
// Torre, con su lugar del juego, su huevo y lo que se hace para conseguirlo, y los que aún no
// tienen guía. Código puro: la página lo pinta en el servidor y la isla cambia la escena y filtra.

import { mediaImageAsset } from '@/lib/media/image-asset'
import type { Media } from '@/payload-types'

import { foldText, type DofusFilter, type DofusTag } from './index-search'
import { dofusPageStrings as s, dofusGuideStrings, dofusIndexStrings as i } from './strings'
import { questRowsAttr, type DofusListDoc } from './page'
import { dofusPlace, type DofusPlace } from './places'
import type { SharedDungeon } from './shared-dungeons'
import type { DofusSteps } from './steps'

export { foldText, matchesDofus, type DofusFilter, type DofusTag } from './index-search'

/** Lo que tienen todos, con guía o sin ella. */
interface DofusEntry {
  name: string
  slug: string
  /** El huevo de su objeto, a su tamaño. */
  egg?: string
  tag?: DofusTag
  tagLabel?: string
  /** El nombre y los otros nombres, sin tildes ni mayúsculas, para la búsqueda. */
  search: string
}

export interface IndexDofus extends DofusEntry {
  href: string
  color?: string
  /** «9 misiones en 1 logro». */
  work: string
  /** «Nivel 180». */
  level?: string
  place?: DofusPlace
  steps: DofusSteps
  /** Sus filas de misiones para el porcentaje de Premium (QUEST-2, questRowsAttr). */
  questRows?: string
}

/** Un Dofus sin guía todavía. */
export interface SoonDofus extends DofusEntry {
  checklist?: string
}

export interface DofusIndexView {
  dofus: IndexDofus[]
  soon: SoonDofus[]
  /** Los filtros que tienen sentido: ninguno si ningún Dofus lleva etiqueta. */
  filters: DofusFilter[]
  /** El que se ve al abrir la página, por su sitio en `dofus`. */
  featured: number
  /** Las mazmorras que piden varios de ellos. */
  shared: SharedDungeon[]
}

/** El Dofus con el que se abre la página, si está. */
const FEATURED = 'dofus-vulbis'

/** «9 misiones en 1 logro»; sin misiones, los logros; una guía escrita, su paso a paso. */
function workLine({ achievements, quests }: Pick<DofusListDoc, 'achievements' | 'quests'>) {
  if (quests && achievements) return i.work(s.quests(quests), s.achievements(achievements))
  if (quests) return s.quests(quests)
  return achievements ? s.achievements(achievements) : s.body
}

export function dofusIndexView(
  docs: DofusListDoc[],
  {
    questRows = new Map(),
    steps = new Map(),
    checklists = new Map(),
    shared = [],
  }: {
    questRows?: ReadonlyMap<number, number[][]>
    steps?: ReadonlyMap<number, DofusSteps>
    checklists?: ReadonlyMap<number, string>
    shared?: SharedDungeon[]
  } = {},
): DofusIndexView {
  const entry = (doc: DofusListDoc): DofusEntry => {
    const egg = mediaImageAsset(doc.egg && typeof doc.egg === 'object' ? (doc.egg as Media) : null)
    return {
      name: doc.name,
      slug: doc.slug,
      ...(egg && { egg: egg.src }),
      ...(doc.tag && { tag: doc.tag, tagLabel: dofusGuideStrings.tags[doc.tag] }),
      search: foldText([doc.name, doc.aliases ?? ''].join(' ')),
    }
  }
  const dofus = docs
    .filter((doc) => doc.state === 'published')
    .map((doc): IndexDofus => {
      const place = dofusPlace(doc.slug)
      const rows = questRowsAttr(questRows.get(doc.id) ?? [])
      const href = `/${doc.slug}`
      return {
        ...entry(doc),
        href,
        ...(doc.color && { color: doc.color }),
        work: workLine(doc),
        ...(doc.level && { level: s.level(doc.level) }),
        ...(place && { place }),
        steps: steps.get(doc.id) ?? {
          title: i.how,
          steps: [{ name: i.followGuide, href }],
          more: 0,
        },
        ...(rows && { questRows: rows }),
      }
    })
  const soon = docs
    .filter((doc) => doc.state !== 'published')
    .map((doc): SoonDofus => {
      const checklist = checklists.get(doc.id)
      return { ...entry(doc), ...(checklist && { checklist }) }
    })
  const tags = (['primordial', 'event'] as const).filter((tag) =>
    [...dofus, ...soon].some((one) => one.tag === tag),
  )
  return {
    dofus,
    soon,
    filters: tags.length ? ['all', ...tags] : [],
    featured: Math.max(
      0,
      dofus.findIndex(({ slug }) => slug === FEATURED),
    ),
    shared,
  }
}
