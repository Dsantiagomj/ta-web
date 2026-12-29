// Por dónde pasa cada checklist, para el índice /checklists: cuántos pasos tiene y en cuál cae cada
// Dofus. Sale de su página publicada, así que lo que cambia Torre cambia también aquí. Código puro
// salvo la lectura (readRoutes).
import type { ImageAsset } from '@/components/ui/types'
import { dofusEgg } from '@/lib/dofus-guides/egg'
import { mediaImageAsset } from '@/lib/media/image-asset'
import type { Media } from '@/payload-types'

import type { GuideArtDoc } from './list'
import { checklistView, type ChecklistData } from './page'
import { readPublishedChecklist } from './published'
import { soulsView } from './souls'

/** Un Dofus de una checklist: el paso en que cae, o ninguno si es el de sus almas. */
export interface RouteDofus {
  name: string
  egg?: ImageAsset
  /** Su guía, si está publicada. */
  href?: string
  n?: number
}

export interface ChecklistRoute {
  /** El ID de la checklist: el que llevan sus marcas en el progreso. */
  id: number
  kind: 'steps' | 'souls'
  /** Sus pasos o, si es de almas, sus almas. */
  size: number
  dofus: RouteDofus[]
  /** El nombre y la zona de cada paso, en su orden, para el mapa del equipo. */
  steps?: RouteStep[]
}

export interface RouteStep {
  name: string
  zone?: string
}

export type ChecklistRoutes = Partial<Record<string, ChecklistRoute>>

/** El Dofus de la propia checklist, el de su guía. */
function ownDofus(guide: unknown): RouteDofus | null {
  if (!guide || typeof guide !== 'object') return null
  const { name, slug, state, ...art } = guide as GuideArtDoc & Record<string, unknown>
  if (typeof name !== 'string') return null
  const media = dofusEgg(art as GuideArtDoc)
  const egg = mediaImageAsset(media && typeof media === 'object' ? (media as Media) : null)
  return { name, ...(egg && { egg }), ...(state === 'published' && { href: `/${slug}` }) }
}

/** `data`, lo publicado de la checklist. El suyo cae en el último paso si ninguno dice que lo da. */
export function checklistRoute(data: Omit<ChecklistData, 'siteUrl'>): ChecklistRoute {
  const { id, dofusGuide } = data.checklist
  const own = ownDofus(dofusGuide)
  if (data.checklist.kind === 'souls') {
    const { souls } = soulsView({
      checklist: data.checklist,
      stages: data.souls?.stages ?? [],
      monsters: data.souls?.monsters ?? {},
      subareas: data.souls?.subareas ?? {},
      dungeons: data.souls?.dungeons ?? [],
      siteUrl: '',
    })
    return { id, kind: 'souls', size: souls.length, dofus: own ? [own] : [] }
  }
  const { road = [], steps } = checklistView({ ...data, siteUrl: '' })
  const dofus = road.flatMap(({ n, dofus: found }) =>
    found.map(({ name, egg, href }): RouteDofus => ({
      name,
      ...(egg && { egg }),
      ...(href && { href }),
      n,
    })),
  )
  if (own && steps.length && !dofus.some(({ name }) => name === own.name)) {
    dofus.push({ ...own, n: steps.length })
  }
  return {
    id,
    kind: 'steps',
    size: steps.length,
    dofus,
    steps: steps.map(({ label, zone }) => ({ name: label, ...(zone && { zone }) })),
  }
}

/** Por dónde pasa cada una de esas checklists; una que no está Publicada no sale. */
export async function readRoutes(slugs: readonly string[]): Promise<ChecklistRoutes> {
  const routes = await Promise.all(
    slugs.map(async (slug) => {
      const data = await readPublishedChecklist(slug)
      return data?.checklist.state === 'published' ? [[slug, checklistRoute(data)] as const] : []
    }),
  )
  return Object.fromEntries(routes.flat())
}
