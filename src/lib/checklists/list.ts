// Las checklists del índice /checklists, del menú, del pie y de la portada, de la colección
// checklists: lo que Torre añade o publica en el panel aparece sin tocar el código. Código
// puro: queries.ts las lee y esto decide qué se enseña y adónde lleva cada una.
import type { ChecklistNavItem } from '@/components/site/nav'
import type { ImageAsset } from '@/components/ui/types'
import type { PageState } from '@/lib/achievements/strings'
import { dofusEgg } from '@/lib/dofus-guides/egg'
import type { Correction } from '@/lib/game-data/correction'
import { mediaImageAsset } from '@/lib/media/image-asset'
import type { Media } from '@/payload-types'

/** El huevo se pinta a 60px como mucho en el menú: basta su archivo de 128px. */
const EGG_SIZE = 128

type Relation<T> = number | T | null | undefined

/** Una checklist como la lee readChecklists: sin pasos, con el huevo y el color de su Dofus. */
export interface ChecklistDoc {
  name: string
  slug: string
  state: PageState
  order?: number | null
  description?: string | null
  legacyHref?: string | null
  /** La ventana del índice: la escena, el PNJ y el color. */
  card?: {
    scene?: Relation<Media>
    npc?: Relation<Media>
    color?: string | null
    /** Los huevos del rush: sus guías de Dofus, con su color y su huevo. */
    crown?: Relation<GuideArtDoc>[] | null
  } | null
  dofusGuide?: Relation<GuideArtDoc>
}

/**
 * Lo que la tarjeta lee de una guía de Dofus: su color y su huevo, el que subió Torre o el
 * del objeto Dofus con su corrección (dofusEgg).
 */
export interface GuideArtDoc {
  color?: string | null
  dofus?: Relation<{ image?: Relation<Media>; correction?: Correction | null }>
  egg?: Relation<Media>
}

/** Una checklist del índice. */
export interface ChecklistEntry {
  name: string
  slug: string
  state: PageState
  /**
   * Su página del sitio si está Publicada; la de Squarespace si está En preparación y tiene
   * `legacyHref`; ninguno si no.
   */
  href?: string
  /** El enlace lleva a la web anterior (Squarespace). */
  legacy?: true
  description?: string
  egg?: ImageAsset
  /** El de la tarjeta si Torre puso uno; si no, el de la guía de su Dofus. */
  color?: string
  /** La zona que se ve por su ventana. */
  scene?: ImageAsset
  /** Su personaje, si no tiene dibujo propio (components/checklists/windows/cast.ts). */
  npc?: ImageAsset
  /** Los huevos de una checklist sin guía de Dofus, como el rush: el primero la representa. */
  crown?: { egg: ImageAsset; color?: string }[]
}

/** La ventana «???» del final del índice: la siguiente checklist que prepara Torre. */
export interface ChecklistTeaser {
  /** Lo que va sobre el nombre («En camino»). */
  label?: string
  /** El nombre («???»). */
  text: string
  scene?: ImageAsset
  egg?: ImageAsset
}

/** El global checklists-index como lo lee readChecklistTeaser. */
export interface ChecklistTeaserDoc {
  teaser?: {
    enabled?: boolean | null
    label?: string | null
    text?: string | null
    scene?: Relation<Media>
    egg?: Relation<Media>
  } | null
}

const object = <T>(value: Relation<T>): T | null =>
  value && typeof value === 'object' ? value : null

const text = (value: string | null | undefined) => value?.trim() || undefined

function link(doc: ChecklistDoc): Pick<ChecklistEntry, 'href' | 'legacy'> {
  if (doc.state === 'published') return { href: `/${doc.slug}` }
  const legacy = text(doc.legacyHref)
  return legacy ? { href: legacy, legacy: true } : {}
}

const image = (value: Relation<Media> | undefined) => mediaImageAsset(object(value ?? null))

/**
 * Las checklists con su enlace, en el orden en que llegan: el de la base (readChecklists
 * ordena por order y name), sin reordenar aquí.
 */
export function checklistEntries(docs: readonly ChecklistDoc[]): ChecklistEntry[] {
  return docs.map((doc) => {
    const guide = object(doc.dofusGuide)
    const egg = image(dofusEgg(guide))
    const description = text(doc.description)
    const color = text(doc.card?.color) ?? text(guide?.color)
    const scene = image(doc.card?.scene)
    const npc = image(doc.card?.npc)
    const crown = (doc.card?.crown ?? []).flatMap((relation) => {
      const art = object(relation)
      const crownEgg = image(dofusEgg(art))
      const crownColor = text(art?.color)
      return crownEgg ? [{ egg: crownEgg, ...(crownColor && { color: crownColor }) }] : []
    })
    return {
      name: doc.name,
      slug: doc.slug,
      state: doc.state,
      ...link(doc),
      ...(description && { description }),
      ...(egg && { egg }),
      ...(color && { color }),
      ...(scene && { scene }),
      ...(npc && { npc }),
      ...(crown.length > 0 && { crown }),
    }
  })
}

/** La ventana «???» si Torre la tiene encendida y con texto; si no, null. */
export function checklistTeaser(
  doc: ChecklistTeaserDoc | null | undefined,
): ChecklistTeaser | null {
  const teaser = doc?.teaser
  const name = text(teaser?.text)
  if (!teaser?.enabled || !name) return null
  const label = text(teaser.label)
  const scene = image(teaser.scene)
  const egg = image(teaser.egg)
  return {
    ...(label && { label }),
    text: name,
    ...(scene && { scene }),
    ...(egg && { egg }),
  }
}

/** Lo que pinta el menú de cada checklist: lo justo, que va en cada página. */
export function checklistNavItems(entries: readonly ChecklistEntry[]): ChecklistNavItem[] {
  return entries.map((entry) => ({
    name: entry.name,
    slug: entry.slug,
    ...(entry.href && { href: entry.href }),
    ...(entry.legacy && { legacy: true as const }),
    ...(entry.description && { description: entry.description }),
    ...(entry.egg && { image: { src: entry.egg.src, size: EGG_SIZE } }),
  }))
}
