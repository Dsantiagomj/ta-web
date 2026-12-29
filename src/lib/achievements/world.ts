// Las zonas del mapa de la portada (src/components/home/world), con lo que hay publicado: el
// nombre y el personaje de cada una son los del índice de metalogros y los títulos de sus
// misiones, los de la búsqueda.
import type { ImageAsset } from '@/components/ui/types'
import type { GuideIndexRow } from '@/lib/search/guide-index'

import type { IndexView } from './metalogros'

export interface WorldZone {
  anchor: string
  name: string
  art?: ImageAsset
  guides: { title: string; slug: string }[]
}

/** Una de las misiones muy leídas del hero (src/components/home/well-read.ts). */
export interface WellRead<Slug extends string = string> {
  slug: Slug
  title: string
  zone?: string
}

type Sections = Pick<IndexView, 'sections'>

/** Las zonas publicadas, por su ancla. */
const openZones = (view: Sections) =>
  new Map(
    view.sections.flatMap(({ zones }) =>
      zones.flatMap((zone) => (zone.off ? [] : [[zone.anchor, zone] as const])),
    ),
  )

/** Los títulos de las misiones pedidas que están publicadas, por su slug. */
function titlesOf(slugs: readonly string[], guides: readonly GuideIndexRow[]) {
  const wanted = new Set(slugs)
  return new Map(
    guides.flatMap(([title, slug]) => (wanted.has(slug) ? [[slug, title] as const] : [])),
  )
}

export function worldZones(
  picks: readonly { anchor: string; guides: readonly string[] }[],
  view: Sections,
  guides: readonly GuideIndexRow[],
): WorldZone[] {
  const zones = openZones(view)
  const titles = titlesOf(
    picks.flatMap((pick) => pick.guides),
    guides,
  )
  return picks.flatMap(({ anchor, guides: slugs }) => {
    const zone = zones.get(anchor)
    if (!zone) return []
    return {
      anchor,
      name: zone.name,
      ...(zone.art && { art: zone.art }),
      guides: slugs.flatMap((slug) => {
        const title = titles.get(slug)
        return title ? [{ title, slug }] : []
      }),
    }
  })
}

export function wellReadGuides<Slug extends string>(
  picks: readonly { slug: Slug; anchor: string }[],
  view: Sections,
  guides: readonly GuideIndexRow[],
): WellRead<Slug>[] {
  const zones = openZones(view)
  const titles = titlesOf(
    picks.map(({ slug }) => slug),
    guides,
  )
  return picks.flatMap(({ slug, anchor }) => {
    const title = titles.get(slug)
    const zone = zones.get(anchor)?.name
    return title ? [{ slug, title, ...(zone && { zone }) }] : []
  })
}
