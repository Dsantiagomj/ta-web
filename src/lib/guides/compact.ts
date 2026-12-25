// El modo compacto de las guías de misión (PREM-2, DESIGN.md, Compact mode). La guía completa
// en /<slug> es ISR y la misma para todos; la compacta vive en /compacto/<slug>, una ruta por
// petición que mira la sesión. Este módulo no lee la sesión: lo importan también las páginas
// ISR (el selector de vista), así que solo toma la forma del Viewer, sin importarlo.

const COMPACT_PREFIX = '/compacto'

/** La guía compacta de una guía de misión. */
export function compactHref(slug: string): string {
  return `${COMPACT_PREFIX}/${slug}`
}

/**
 * El enlace de la tarjeta de la siguiente misión dentro del modo compacto: una guía de este
 * sitio (`/<slug>`) sigue en compacto; cualquier otro enlace se queda como está.
 */
export function compactNextHref(href: string): string {
  const slug = /^\/([^/?#]+)$/.exec(href)?.[1]
  return slug ? compactHref(slug) : href
}

/** Lo que hace falta saber de quien mira: lo da `getViewer` (src/lib/members/viewer.ts). */
type ViewerPremium = { signedIn: false } | { signedIn: true; premium: boolean }

/** Solo un miembro con Premium ahora ve la guía compacta; el resto va a la completa. */
export function seesCompact(viewer: ViewerPremium): boolean {
  return viewer.signedIn && viewer.premium
}
