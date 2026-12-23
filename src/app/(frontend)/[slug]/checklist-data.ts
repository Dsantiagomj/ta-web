import config from '@payload-config'
import { getPayload } from 'payload'
import { cache } from 'react'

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
