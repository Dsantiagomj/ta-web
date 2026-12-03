// Vista previa de borradores desde el panel (DESIGN.md, Quest guide; AGENTS.md, Payload
// rules). El panel abre /vista-previa?slug=…, que exige la sesión de Payload y lleva a
// /vista-previa/<slug>: la página con el último borrador, pintada en cada petición y solo para
// quien tenga sesión. La página pública (/<slug>) nunca enseña un borrador.

import { isGuideSlug } from './slug'

export const PREVIEW_PATH = '/vista-previa'

/** La dirección de la vista previa de la página de un slug. */
export function previewPagePath(slug: string): string {
  return `${PREVIEW_PATH}/${slug}`
}

/** El slug de una dirección de vista previa (/vista-previa/<slug>), o null si no lo es. */
export function previewSlug(pathname: string | null): string | null {
  const match = pathname && new RegExp(`^${PREVIEW_PATH}/([^/]+)$`).exec(pathname)
  if (!match) return null
  try {
    return decodeURIComponent(match[1])
  } catch {
    return null
  }
}

/** La URL de la vista previa de una guía, o null si aún no tiene un slug de guía. */
export function guidePreviewUrl(slug: unknown, origin: string): string | null {
  if (typeof slug !== 'string' || !isGuideSlug(slug)) return null
  return `${origin}${PREVIEW_PATH}?slug=${slug}`
}

/**
 * El origen del sitio para el iframe de la vista previa en vivo. Tiene que ser absoluto:
 * el panel le manda los mensajes con postMessage a ese origen. Detrás del proxy de Railway
 * la petición no conoce el dominio público, así que manda NEXT_PUBLIC_SITE_URL.
 */
export function previewOrigin(env: Record<string, string | undefined>, requestOrigin: string) {
  return env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, '') || requestOrigin
}
