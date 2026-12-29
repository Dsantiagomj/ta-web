import type { ImageAsset } from '@/components/ui/types'
import type { ChecklistRoutes } from '@/lib/checklists/routes'

import type { CastMember } from '../windows/cast'

/** Una checklist que da ese Dofus y el paso en que cae; ninguno si sale de sus almas. */
export interface FoundIn {
  slug: string
  n?: number
}
export interface FinderDofus {
  name: string
  egg: ImageAsset
  /** Su guía, si está publicada. */
  href?: string
  in: FoundIn[]
}

/**
 * Los Dofus de todas las checklists, en el orden del camino más largo, y en cuáles sale cada uno. Uno
 * sin huevo no se puede elegir: la lista son sus dibujos.
 */
export function finderDofus(cast: readonly CastMember[], routes: ChecklistRoutes): FinderDofus[] {
  const roads = cast.flatMap(({ entry }) => {
    const route = entry.href ? routes[entry.slug] : undefined
    return route ? [{ slug: entry.slug, dofus: route.dofus }] : []
  })
  const all = [...roads].sort((a, b) => b.dofus.length - a.dofus.length).flatMap((r) => r.dofus)
  const names = new Set(all.map(({ name }) => name))
  return [...names].flatMap((name) => {
    const same = all.filter((dofus) => dofus.name === name)
    const egg = same.find((dofus) => dofus.egg)?.egg
    const href = same.find((dofus) => dofus.href)?.href
    if (!egg) return []
    const found = roads.flatMap(({ slug, dofus }): FoundIn[] => {
      const one = dofus.find((each) => each.name === name)
      return one ? [{ slug, ...(one.n && { n: one.n }) }] : []
    })
    return [{ name, egg, ...(href && { href }), in: found }]
  })
}

/** El que sale elegido: el que dan más checklists. */
export const firstPick = (all: readonly FinderDofus[]): FinderDofus | undefined =>
  all.reduce<FinderDofus | undefined>(
    (best, dofus) => (best && best.in.length >= dofus.in.length ? best : dofus),
    undefined,
  )
