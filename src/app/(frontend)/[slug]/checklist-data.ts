import * as Sentry from '@sentry/nextjs'
import { unstable_cache } from 'next/cache'
import { unstable_rethrow } from 'next/navigation'

import type { ChecklistDetails } from '@/lib/checklists/details'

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
