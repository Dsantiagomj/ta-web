import config from '@payload-config'
import { headers } from 'next/headers'
import { getPayload } from 'payload'
import { cache } from 'react'

import { hydrateAchievement, readAchievement } from '@/lib/achievements/published'
import { readChecklistDetails } from '@/lib/checklists/queries'
import { hydrateDofus, readDofus } from '@/lib/dofus-guides/published'
import { readGuide } from '@/lib/guides/published'
import { readPage } from '@/lib/pages/published'
import { SITE_URL } from '@/lib/site/origin'
import type { User } from '@/payload-types'

import { readChecklistPage } from '../../[slug]/checklist-data'
import type { SlugSource } from '../../[slug]/slug-source'

// Lo que lee la vista previa de un borrador: el último, también En preparación, sin caché y
// para el usuario del panel de esta petición. Es lo único del sitio que lee la sesión, y por
// eso vive en su propia ruta dinámica: la página pública no puede leerla sin dejar de
// guardarse en la CDN.

/** El usuario del panel de esta petición, o null; una lectura por petición. */
export const previewUser = cache(async (): Promise<User | null> => {
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: await headers() })
  return (user as User | null) ?? null
})

/** Lee con el borrador del usuario; sin sesión no hay nada que enseñar. */
async function asUser<T>(read: (user: User) => Promise<T | null>): Promise<T | null> {
  const user = await previewUser()
  return user ? read(user) : null
}

export const previewSource: SlugSource = {
  guide: cache(async (slug) =>
    asUser(async (user) => {
      const page = await readGuide(slug, { preview: { user } })
      return page && { ...page, preview: true }
    }),
  ),
  achievement: cache(async (slug) =>
    asUser(async (user) => {
      const stored = await readAchievement(slug, { preview: { user } })
      return stored && hydrateAchievement(stored, true)
    }),
  ),
  dofus: cache(async (slug) =>
    asUser(async (user) => {
      const stored = await readDofus(slug, { preview: { user } })
      return stored && hydrateDofus(stored, true)
    }),
  ),
  sitePage: cache(async (slug) =>
    asUser(async (user) => {
      const page = await readPage(slug, { preview: { user } })
      return page && { page, preview: true }
    }),
  ),
  checklist: cache(async (slug) =>
    asUser(async (user) => {
      const stored = await readChecklistPage(slug, { preview: { user } })
      return stored && { ...stored, siteUrl: SITE_URL, preview: true }
    }),
  ),
  checklistDetails: cache(async (slug) =>
    asUser(async (user) =>
      readChecklistDetails(await getPayload({ config }), slug, { preview: { user } }),
    ),
  ),
}
