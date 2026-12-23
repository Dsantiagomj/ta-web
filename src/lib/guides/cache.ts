// Caché de las páginas de guía (AGENTS.md, Next rules, Revalidate on publish).
//
// Lo que se guarda es la guía leída de Postgres (src/lib/site/cached-read.ts). Los hooks de
// quest-guides y media la caducan al guardar desde el panel. Lo que se escribe fuera del servidor
// (la importación, pnpm data:quests) no puede avisarle: se ve en un día como mucho
// (src/lib/site/data-cache.ts).
//
// Esta etiqueta marca las listas (el menú, las cifras, la búsqueda, los índices); la lectura de
// la página de cada documento lleva docTag y dataTag (src/lib/site/doc-tag.ts). Los hooks solo
// la caducan cuando cambia algo que leen las listas (src/collections/revalidate-guides.ts).

export const GUIDE_PAGES_TAG = 'guide-pages'
