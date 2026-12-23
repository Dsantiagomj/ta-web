import config from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'
import { cache } from 'react'

import { ACHIEVEMENT_PAGES_REVALIDATE } from '@/lib/achievements/cache'
import { warnNearCacheLimit } from '@/lib/site/cache-size'
import { dataTag, docTag } from '@/lib/site/doc-tag'
import type { AchievementPageData } from '@/lib/achievements/page'
import { readAchievementPage, type ReadAchievementOptions } from '@/lib/achievements/queries'
import { SITE_URL } from '@/lib/site/origin'

// unstable_cache guarda JSON: los PNJ, los objetos de las notas y los jefes de las mazmorras
// van como pares y se vuelven a juntar al leer. Una entrada guardada antes de noteItems o de
// dungeonBosses da un Map vacío.
export async function readAchievement(slug: string, options?: ReadAchievementOptions) {
  const payload = await getPayload({ config })
  const data = await readAchievementPage(payload, slug, options)
  return (
    data && {
      ...data,
      givers: [...data.givers],
      noteItems: [...data.noteItems],
      dungeonBosses: [...data.dungeonBosses],
    }
  )
}

// Lo publicado, en caché con la etiqueta de la propia página y la de los datos de todas
// (src/lib/site/doc-tag.ts).
const readPublished = (slug: string) =>
  unstable_cache(
    async () =>
      warnNearCacheLimit(
        {
          area: 'logros',
          slug,
          label: `El logro ${slug}`,
          trimIn: 'src/lib/achievements/queries.ts',
        },
        await readAchievement(slug),
      ),
    ['achievement-page', slug],
    {
      tags: [docTag('achievement-pages', slug), dataTag('achievement-pages')],
      revalidate: ACHIEVEMENT_PAGES_REVALIDATE,
    },
  )()

/** Lo leído (pares, como los guarda unstable_cache) vuelto a juntar en mapas para pintar. */
export function hydrateAchievement(
  stored: NonNullable<Awaited<ReturnType<typeof readAchievement>>>,
  preview: boolean,
): AchievementPageData & { preview: boolean } {
  return {
    ...stored,
    givers: new Map(stored.givers),
    noteItems: new Map(stored.noteItems),
    dungeonBosses: new Map(stored.dungeonBosses ?? []),
    siteUrl: SITE_URL,
    preview,
  }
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
