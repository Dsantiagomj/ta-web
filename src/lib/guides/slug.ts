// La URL de una guía es /<slug>, en la raíz del sitio (AGENTS.md, Language). Sin
// dependencias: lo usan la colección, el hook de autorrelleno y la página.

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/**
 * Rutas de primer nivel del sitio: ganan a /[slug], así que una guía con ese slug no se
 * vería nunca. Cada ruta nueva de primer nivel se añade aquí.
 */
export const RESERVED_SLUGS: readonly string[] = [
  'admin',
  'api',
  'sistema',
  'vista-previa',
  'metalogros',
  'guias-dofus',
  'checklists',
  'buscar',
  // Las páginas de las cuentas de miembros: entrar, la cuenta, la oferta premium y el modo
  // compacto. Sus páginas llegan después; el slug se guarda ya para que ningún documento
  // se quede con su dirección.
  'entrar',
  'cuenta',
  'premium',
  'compacto',
  // Las guías guardadas de la cuenta y la página que sale sin red (PREM-14).
  'guardadas',
  'sin-conexion',
  // El planificador de Dofus (PREM-10).
  'planificador',
  // El tablero de anuncios (C1).
  'tablero',
  // El intercambio de almas (C2).
  'intercambios',
  // La invitación a un grupo de checklist, /grupo/<código> (PREM-7).
  'grupo',
  // Los juegos: /juegos, /juegos/mapa y /juegos/monstruo.
  'juegos',
  // El Almanax.
  'almanax',
  // Las novedades de la web, escritas en el repo (src/lib/news/news.json).
  'novedades',
  // La tarjeta de la marca al compartir (src/app/(frontend)/og/route.ts).
  'og',
  // La ruta con la que el proxy resuelve una dirección desconocida (src/proxy.ts).
  'slug-conocido',
]

/** Slug plano en ASCII: minúsculas, cifras y guiones sueltos, sin guiones en los extremos. */
export function isSlugFormat(value: string | null | undefined): value is string {
  return Boolean(value && SLUG.test(value))
}

export function isReservedSlug(value: string): boolean {
  return RESERVED_SLUGS.includes(value)
}

/** Si el valor puede ser la URL de una guía: buen formato y sin chocar con otra ruta. */
export function isGuideSlug(value: string | null | undefined): value is string {
  return isSlugFormat(value) && !isReservedSlug(value)
}
