// Lo que se lee de una página enlazada en un texto: lo justo para su enlace (linkHref,
// src/lib/guides/rich-links.ts). Sin esto, Payload trae el documento enlazado entero, con su
// cuerpo, sus capturas y las páginas que enlaza a su vez: una guía de 0,1 MB con cuatro enlaces
// pasaba de 1,5 MB, y por encima de 2 MB Next no la guarda en su caché (./cache-size.ts).

/**
 * El `populate` de una lectura con texto enriquecido. Una lectura que necesita más de una de estas
 * colecciones la vuelve a poner detrás, con sus campos y estos.
 */
export const LINKED_PAGES = {
  'quest-guides': { slug: true },
  'achievement-pages': { slug: true, state: true },
  'dofus-guides': { slug: true, state: true },
  pages: { slug: true, state: true, legacyHref: true },
  checklists: { slug: true, state: true, legacyHref: true },
  // Todavía sin página en /<slug>: un enlace a ellas no lleva a nada.
  'class-pages': { slug: true },
  'dungeon-pages': { slug: true },
} as const
