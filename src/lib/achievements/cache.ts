// Caché de las páginas de logro, como la de las guías (src/lib/guides/cache.ts): lo que se
// guarda es lo leído de Postgres, con esta etiqueta. La caducan los hooks de las páginas de
// logro, de los metalogros, de las guías (sus tarjetas enlazan las guías publicadas) y de
// Media. Lo que se escribe fuera del servidor (pnpm data:quests, la importación) se ve en
// un día como mucho (src/lib/site/data-cache.ts).
//
// Esta etiqueta marca las listas (el menú, las cifras, la búsqueda, los índices); la lectura de
// la página de cada documento lleva docTag y dataTag (src/lib/site/doc-tag.ts). Los hooks solo
// la caducan cuando cambia algo que leen las listas (src/collections/revalidate-guides.ts).

export const ACHIEVEMENT_PAGES_TAG = 'achievement-pages'
