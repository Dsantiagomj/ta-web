import config from '@payload-config'
import * as Sentry from '@sentry/nextjs'
import { unstable_cache } from 'next/cache'
import { unstable_rethrow } from 'next/navigation'
import { getPayload } from 'payload'
import { cache } from 'react'

import type { ChecklistDetails } from '@/lib/checklists/details'
import type { ChecklistData } from '@/lib/checklists/page'
import { readPublishedChecklist, readPublishedDetails } from '@/lib/checklists/published'
import { readChecklist, type ReadChecklistOptions } from '@/lib/checklists/queries'
import { SITE_URL } from '@/lib/site/origin'

export async function readChecklistPage(slug: string, options?: ReadChecklistOptions) {
  const payload = await getPayload({ config })
  return readChecklist(payload, slug, options)
}

/**
 * La checklist publicada del slug, una vez por petición, también En preparación (la página
 * manda esas a la checklist de Squarespace). Nunca lee la petición: el borrador sale de
 * vista-previa/[slug]/preview-data.ts.
 */
export const loadChecklist = cache(
  async (slug: string): Promise<(ChecklistData & { preview: boolean }) | null> => {
    const stored = await readPublishedChecklist(slug)
    return stored && { ...stored, siteUrl: SITE_URL, preview: false }
  },
)

/** Quién da cada misión de la checklist y dónde está cada objetivo, una vez por petición. */
export const loadChecklistDetails = cache(readPublishedDetails)

/** Los detalles que lee una página, `null` si la checklist no los tiene o `failed` si no se pudieron leer. */
export type PageDetails = ChecklistDetails | null | 'failed'

/**
 * Lee los detalles para una página, que sin ellos se pinta igual y dice qué falta. El fallo va a
 * Sentry desde aquí: como no tumba la página, Next no lo cuenta.
 */
export async function pageDetails(
  slug: string,
  read: (slug: string) => Promise<ChecklistDetails | null>,
): Promise<PageDetails> {
  try {
    return await read(slug)
  } catch (error) {
    unstable_rethrow(error)
    console.error(error)
    Sentry.captureException(error, { tags: { area: 'checklists' }, extra: { slug } })
    return 'failed'
  }
}

/**
 * Baja a un minuto lo que se guarda la página que se está generando, que sería un día: Next le da
 * la caducidad más corta de lo que lee, y es lo único que puede decidirla al pintar.
 */
export const regenerateSoon = unstable_cache(async () => true, ['checklist-regenerate-soon'], {
  revalidate: 60,
})
