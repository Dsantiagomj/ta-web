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

export function worldZones(
  picks: readonly { anchor: string; guides: readonly string[] }[],
  view: Pick<IndexView, 'sections'>,
  guides: readonly GuideIndexRow[],
): WorldZone[] {
  const zones = new Map(
    view.sections.flatMap(({ zones: list }) => list.map((zone) => [zone.anchor, zone] as const)),
  )
  const wanted = new Set(picks.flatMap((pick) => pick.guides))
  const titles = new Map(
    guides.flatMap(([title, slug]) => (wanted.has(slug) ? [[slug, title] as const] : [])),
  )
  return picks.flatMap(({ anchor, guides: slugs }) => {
    const zone = zones.get(anchor)
    if (!zone || zone.off) return []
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
