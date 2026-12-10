// La etiqueta de caché de un documento con página propia (AGENTS.md, Revalidate on publish):
// la lectura en caché de su página la lleva junto a la de su colección, y los hooks del panel
// caducan solo esta cuando lo publicado cambia en campos que únicamente enseña su página
// (src/collections/public-change.ts). Va por slug, que es lo que reciben las lecturas.

export type PageCollection = 'quest-guides' | 'pages' | 'dofus-guides' | 'checklists'

export function docTag(collection: PageCollection, slug: string): string {
  return `${collection}:${slug}`
}

/**
 * La lectura del sitemap: lleva la fecha de cada página, así que caduca con cualquier cambio
 * publicado, también el que solo toca la página propia.
 */
export const SITEMAP_TAG = 'sitemap'
