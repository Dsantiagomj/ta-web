// Caché de las guías de Dofus, como la de las páginas de logro (src/lib/achievements/cache.ts):
// lo que se guarda es lo leído de Postgres, con esta etiqueta. La caducan los hooks de las
// guías de Dofus y de lo que enseñan: las páginas de logro y sus metalogros (las misiones de
// cada logro), las guías de misión (los enlaces de esas misiones) y Media (iconos, renders y
// capturas). Lo que se escribe fuera del servidor (la importación) se ve en un día como
// mucho (src/lib/site/data-cache.ts).
//
// Esta etiqueta marca las listas (el menú, las cifras, la búsqueda, los índices); la lectura de
// la página de cada documento lleva docTag y dataTag (src/lib/site/doc-tag.ts). Los hooks solo
// la caducan cuando cambia algo que leen las listas (src/collections/revalidate-guides.ts).

export const DOFUS_GUIDES_TAG = 'dofus-guides'
