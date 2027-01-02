import { answerLookup, type SlugAnswer } from '@/lib/redirects/known-slugs'
import { refreshSlugSnapshot, snapshotAnswer } from '@/lib/redirects/slug-snapshot'

import { loadSlugLookup } from './site-data'

/** Qué responde /<slug>: de la copia en memoria o, sin ella, de la lista en caché. */
export const readSlugAnswer = async (slug: string): Promise<SlugAnswer> =>
  snapshotAnswer(slug) ?? answerLookup(await refreshSlugSnapshot(loadSlugLookup), slug)

/**
 * Si `slug` es de alguna página publicada. Lo miran las rutas con un slug que el proxy deja pasar
 * sin preguntar (/api/… y /compacto/…) antes de leer el documento: esa lectura guarda en la caché
 * una entrada por slug, también la vacía de una dirección inventada. Si la lista no se puede leer,
 * contesta que sí: que falle, si falla, la lectura del documento.
 */
export async function isKnownSlug(slug: string): Promise<boolean> {
  try {
    return (await readSlugAnswer(slug)).known
  } catch {
    return true
  }
}
