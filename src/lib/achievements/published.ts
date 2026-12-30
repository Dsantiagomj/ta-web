import { cache } from 'react'

import { cachedDoc, sitePayload } from '@/lib/site/cached-read'
import { SITE_URL } from '@/lib/site/origin'
import type { PreviewOptions } from '@/lib/site/read-access'
import { restoreMaps, storeMaps } from '@/lib/site/stored-maps'

import type { AchievementPageData } from './page'
import { readAchievementPage } from './queries'

// Los PNJ, los objetos de las notas, los jefes de las mazmorras y las subzonas.
const MAPS = ['givers', 'noteItems', 'dungeonBosses', 'subAreas'] as const

export async function readAchievement(slug: string, options?: PreviewOptions) {
  const data = await readAchievementPage(await sitePayload(), slug, options)
  return data && storeMaps(data, MAPS)
}

const readPublished = cachedDoc({
  key: 'achievement-page',
  collection: 'achievement-pages',
  area: 'logros',
  label: 'El logro',
  trimIn: 'src/lib/achievements/queries.ts',
  read: readAchievement,
})

/** Lo leído, con sus mapas otra vez juntos para pintar. */
export function hydrateAchievement(
  stored: NonNullable<Awaited<ReturnType<typeof readAchievement>>>,
  preview: boolean,
): AchievementPageData & { preview: boolean } {
  const data = restoreMaps<Omit<AchievementPageData, 'siteUrl'>, (typeof MAPS)[number]>(
    stored,
    MAPS,
  )
  return { ...data, siteUrl: SITE_URL, preview }
}

/**
 * La página del logro publicada, una vez por petición. Nunca lee la petición: el borrador,
 * también En preparación, sale de vista-previa/[slug]/preview-data.ts.
 */
export const loadAchievementPage = cache(
  async (slug: string): Promise<(AchievementPageData & { preview: boolean }) | null> => {
    const stored = await readPublished(slug)
    return stored && hydrateAchievement(stored, false)
  },
)
