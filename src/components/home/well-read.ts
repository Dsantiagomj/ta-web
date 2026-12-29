/**
 * Las misiones de «Muy leídas ahora», bajo la búsqueda del hero, y su zona (el ancla de
 * /metalogros, de donde sale su nombre). Se eligen a mano con Umami (28 días, leído el
 * 2026-12-28; sin las de temporada); una que no está publicada no sale. Una nueva necesita su
 * dibujo: scripts/build-home-hero.ts.
 */
export const WELL_READ = [
  { slug: 'el-receptaculo-de-los-dofus', anchor: 'astrub' },
  { slug: 'aqui-huele-a-gas', anchor: 'astrub' },
  { slug: 'los-monologos-de-la-vacuna', anchor: 'isla-de-frigost' },
  { slug: 'la-ciudad-del-mal-innombrable', anchor: 'dimensiones-divinas' },
] as const

export type WellReadSlug = (typeof WELL_READ)[number]['slug']
