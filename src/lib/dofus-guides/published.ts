import config from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'
import { cache } from 'react'

import { DOFUS_GUIDES_REVALIDATE } from '@/lib/dofus-guides/cache'
import { warnNearCacheLimit } from '@/lib/site/cache-size'
import { dataTag, docTag } from '@/lib/site/doc-tag'
import type { DofusGuideData } from '@/lib/dofus-guides/page'
import { readDofusGuide, type ReadDofusGuideOptions } from '@/lib/dofus-guides/queries'
import { SITE_URL } from '@/lib/site/origin'

// unstable_cache guarda JSON: los mapas van como pares y se vuelven a juntar al leer. Una
// entrada guardada antes de dungeonBosses, de noteItems o de sharedQuests da un Map vacío.
export async function readDofus(slug: string, options?: ReadDofusGuideOptions) {
  const payload = await getPayload({ config })
  const data = await readDofusGuide(payload, slug, options)
  return (
    data && {
      ...data,
      achievements: [...data.achievements],
      questGuides: [...data.questGuides],
      guideByQuest: [...data.guideByQuest],
      sharedQuests: [...(data.sharedQuests ?? [])],
      givers: [...data.givers],
      dungeonBosses: [...data.dungeonBosses],
      noteItems: [...(data.noteItems ?? [])],
    }
  )
}

// Lo publicado, en caché con la etiqueta de la propia guía y la de los datos de todas
// (src/lib/site/doc-tag.ts).
const readPublished = (slug: string) =>
  unstable_cache(
    async () =>
      warnNearCacheLimit(
        {
          area: 'guias-dofus',
          slug,
          label: `La guía de Dofus ${slug}`,
          trimIn: 'src/lib/dofus-guides/queries.ts',
        },
        await readDofus(slug),
      ),
    ['dofus-guide', slug],
    {
      tags: [docTag('dofus-guides', slug), dataTag('dofus-guides')],
      revalidate: DOFUS_GUIDES_REVALIDATE,
    },
  )()

/** Lo leído (pares, como los guarda unstable_cache) vuelto a juntar en mapas para pintar. */
export function hydrateDofus(
  stored: NonNullable<Awaited<ReturnType<typeof readDofus>>>,
  preview: boolean,
): DofusGuideData & { preview: boolean } {
  return {
    ...stored,
    achievements: new Map(stored.achievements),
    questGuides: new Map(stored.questGuides),
    guideByQuest: new Map(stored.guideByQuest),
    sharedQuests: new Map(stored.sharedQuests ?? []),
    givers: new Map(stored.givers),
    dungeonBosses: new Map(stored.dungeonBosses ?? []),
    noteItems: new Map(stored.noteItems ?? []),
    siteUrl: SITE_URL,
    preview,
  }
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
