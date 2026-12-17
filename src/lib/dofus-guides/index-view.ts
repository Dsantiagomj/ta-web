// El índice de las guías de Dofus (DESIGN.md, Dofus guides index): una tarjeta por Dofus, en
// el orden de Torre, con lo que guarda la colección. Código puro: la página lo pinta en el
// servidor y la isla del índice filtra las tarjetas con matchesDofus.

import type { ImageAsset } from '@/components/ui/types'
import { mediaImageAsset } from '@/lib/media/image-asset'
import type { Media } from '@/payload-types'

import { eggLine } from './egg-line'
import { dofusMeta, questRowsAttr, type DofusListDoc } from './page'
import { dofusGuideStrings } from './strings'

import { foldText, type DofusFilter, type DofusTag } from './index-search'

export { foldText, matchesDofus, type DofusFilter, type DofusTag } from './index-search'

export interface DofusCard {
  name: string
  slug: string
  href?: string
  disabled: boolean
  egg?: ImageAsset
  color?: string
  /** El borde en su color, oscurecido o aclarado hasta 3:1 en cada modo (egg-line.ts). */
  line?: { dark: string; light: string }
  tag?: DofusTag
  tagLabel?: string
  /** «7 logros», «40 misiones», «Nivel 180»; solo «Nivel 20» si está En preparación. */
  meta: string[]
  /** El nombre y los otros nombres, sin tildes ni mayúsculas, para la búsqueda. */
  search: string
  /** Sus filas de misiones para el porcentaje de Premium (QUEST-2, questRowsAttr). */
  questRows?: string
}

export interface DofusIndexView {
  cards: DofusCard[]
  /** Los filtros que tienen sentido: ninguno si ningún Dofus lleva etiqueta. */
  filters: DofusFilter[]
}

export function dofusIndexView(
  docs: DofusListDoc[],
  questRows: ReadonlyMap<number, number[][]> = new Map(),
): DofusIndexView {
  const cards = docs.map((doc): DofusCard => {
    const disabled = doc.state !== 'published'
    const egg = mediaImageAsset(doc.egg && typeof doc.egg === 'object' ? (doc.egg as Media) : null)
    const tag = doc.tag ?? undefined
    const line = eggLine(doc.color)
    const rows = disabled ? undefined : questRowsAttr(questRows.get(doc.id) ?? [])
    const meta = disabled
      ? dofusMeta({ achievements: 0, quests: 0, level: doc.level })
      : dofusMeta(doc)
    return {
      name: doc.name,
      slug: doc.slug,
      ...(!disabled && { href: `/${doc.slug}` }),
      disabled,
      ...(egg && { egg }),
      ...(doc.color && { color: doc.color }),
      ...(line && { line }),
      ...(tag && { tag, tagLabel: dofusGuideStrings.tags[tag] }),
      meta,
      search: foldText([doc.name, doc.aliases ?? ''].join(' ')),
      ...(rows && { questRows: rows }),
    }
  })
  const tags = (['primordial', 'event'] as const).filter((tag) =>
    cards.some((card) => card.tag === tag),
  )
  return { cards, filters: tags.length ? ['all', ...tags] : [] }
}
