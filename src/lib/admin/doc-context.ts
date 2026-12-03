/**
 * Dónde se ve un documento del panel, para la tarjeta de arriba del formulario (DocContext). Cada
 * entrada es un texto y, si enlaza, una ruta de la web: `{slug}` en la ruta es la dirección del
 * documento y `{path}` en el texto, la ruta ya resuelta («su página {path}»).
 */
export type ContextShow = { text: string; path?: string }
export type ResolvedShow = { text: string; href?: string }

const SLUG = '{slug}'

/**
 * Resuelve las entradas con la dirección del documento. Sin dirección todavía (un documento
 * nuevo), las que dependen de ella no salen: un enlace a «/» confundiría.
 */
export function contextShows(
  shows: ContextShow[],
  slug: string | null | undefined,
): ResolvedShow[] {
  const own = (slug ?? '').trim().replace(/^\/+/, '')
  return shows.flatMap(({ text, path }) => {
    if (!path) return [{ text }]
    if (path.includes(SLUG) && !own) return []
    const href = path.replaceAll(SLUG, own)
    return [{ text: text.replaceAll('{path}', href), href }]
  })
}
