import { cache } from 'react'

import { cachedDoc, sitePayload } from '@/lib/site/cached-read'
import { SITE_URL } from '@/lib/site/origin'
import type { PreviewOptions } from '@/lib/site/read-access'
import { restoreMaps, storeMaps } from '@/lib/site/stored-maps'

import type { DofusGuideData } from './page'
import { readDofusGuide } from './queries'

const MAPS = [
  'achievements',
  'questGuides',
  'guideByQuest',
  'sharedQuests',
  'givers',
  'questPlaces',
  'prerequisiteGuides',
  'dungeonBosses',
  'noteItems',
] as const

export async function readDofus(slug: string, options?: PreviewOptions) {
  const data = await readDofusGuide(await sitePayload(), slug, options)
  return data && storeMaps(data, MAPS)
}

const readPublished = cachedDoc({
  key: 'dofus-guide',
  collection: 'dofus-guides',
  area: 'guias-dofus',
  label: 'La guía de Dofus',
  trimIn: 'src/lib/dofus-guides/queries.ts',
  read: readDofus,
})

/** Lo leído, con sus mapas otra vez juntos para pintar. */
export function hydrateDofus(
  stored: NonNullable<Awaited<ReturnType<typeof readDofus>>>,
  preview: boolean,
): DofusGuideData & { preview: boolean } {
  const data = restoreMaps<Omit<DofusGuideData, 'siteUrl'>, (typeof MAPS)[number]>(stored, MAPS)
  return { ...data, siteUrl: SITE_URL, preview }
}

/**
 * La guía de Dofus publicada del slug, una vez por petición. Nunca lee la petición: el
 * borrador, también En preparación, sale de vista-previa/[slug]/preview-data.ts.
 */
export const loadDofusGuide = cache(
  async (slug: string): Promise<(DofusGuideData & { preview: boolean }) | null> => {
    const stored = await readPublished(slug)
    return stored && hydrateDofus(stored, false)
  },
)
