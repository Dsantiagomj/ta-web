// Caché de las páginas sueltas (emotes, cómo llegar a un sitio, textos legales), como la de
// las guías de Dofus (src/lib/dofus-guides/cache.ts): lo que se guarda es lo leído de
// Postgres, con esta etiqueta. La caducan los hooks de las páginas y de Media (las imágenes
// de su cuerpo). Lo que se escribe fuera del servidor (la importación) se ve en un día como
// mucho (src/lib/site/data-cache.ts).
//
// Esta etiqueta marca las listas (el menú, las cifras, la búsqueda, los índices); la lectura de
// la página de cada documento lleva docTag y dataTag (src/lib/site/doc-tag.ts). Los hooks solo
// la caducan cuando cambia algo que leen las listas (src/collections/revalidate-guides.ts).

export const PAGES_TAG = 'pages'
