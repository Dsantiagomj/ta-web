// Las etiquetas de caché de las páginas de un documento (AGENTS.md, Revalidate on publish).
//
// La lectura en caché de la página de un documento lleva dos: la suya (docTag, por slug, que es
// lo que reciben las lecturas) y la de los datos de todas las de su tipo (dataTag). Las de las
// colecciones (GUIDE_PAGES_TAG y las demás) ya no van en esas lecturas: solo en las listas que
// salen en todas las páginas (el menú, las cifras, la búsqueda, los slugs, los índices). Así,
// caducar una lista vuelve a pintar el HTML de cada página con sus datos en caché, sin volver a
// leer Postgres, y los hooks del panel caducan solo las páginas que enseñan lo que cambió
// (src/collections/public-change.ts, src/collections/revalidate-guides.ts).

export type PageCollection =
  'quest-guides' | 'achievement-pages' | 'pages' | 'dofus-guides' | 'checklists'

export function docTag(collection: PageCollection, slug: string): string {
  return `${collection}:${slug}`
}

/** Los datos de todas las páginas de un tipo: lo que no se puede rastrear (datos del juego, Media). */
export function dataTag(collection: PageCollection): string {
  return `data:${collection}`
}

/**
 * La lectura del sitemap: lleva la fecha de cada página, así que caduca con cualquier cambio
 * publicado, también el que solo toca la página propia.
 */
export const SITEMAP_TAG = 'sitemap'
