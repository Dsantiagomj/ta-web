// El arte propio del índice /guias-dofus (public/img/dofus, scripts/build-dofus-places.ts): el
// lugar del juego de cada Dofus y su huevo en grande. Un Dofus que no está aquí se pinta igual,
// con su color y el huevo de su objeto (DESIGN.md, Dofus guides index). Código puro.

/** El nombre de su arte, por el slug de su guía. */
export const DOFUS_PLACES: Readonly<Record<string, string>> = {
  dofawa: 'dofawa',
  'dofus-plateado': 'dofus-plateado',
  'dofus-cacao': 'dofus-cacao',
  dokoko: 'dokoko',
  'dofus-esmeralda': 'dofus-esmeralda',
  'dofus-ocre': 'dofus-ocre',
  'dofus-zanahowia': 'dofus-zanahowia',
  'dofus-vigilante': 'dofus-vigilante',
  'dofus-de-los-hielos': 'dofus-de-los-hielos',
  'dofus-turquesa': 'dofus-turquesa',
  'dofus-purpura': 'dofus-purpura',
  dosaurio: 'dosaurio',
  domakuro: 'domakuro',
  dorigami: 'dorigami',
  'dofus-vulbis': 'dofus-vulbis',
  'misiones-nebuloso': 'dofus-nebuloso',
  'dofus-abisal': 'dofus-abisal',
  'dofus-marfil': 'dofus-marfil',
  'dofus-ebano': 'dofus-ebano',
  'dofus-moteado': 'dofus-moteado',
  'pinata-de-pino': 'pinata-de-pino',
}

/** Los anchos de cada lugar, del más estrecho al más ancho. */
export const PLACE_WIDTHS = [800, 1600] as const
/** El lado del huevo en grande. */
export const EGG_SIZE = 512

export interface DofusPlace {
  /** El lugar: src, el más estrecho. */
  src: string
  srcSet: string
  /** El huevo en grande. */
  egg: string
}

/** El arte de un Dofus, o undefined si aún no tiene. */
export function dofusPlace(slug: string): DofusPlace | undefined {
  const name = Object.hasOwn(DOFUS_PLACES, slug) ? DOFUS_PLACES[slug] : undefined
  if (!name) return undefined
  const file = (width: number) => `/img/dofus/lugar-${name}-${width}.avif`
  return {
    src: file(PLACE_WIDTHS[0]),
    srcSet: PLACE_WIDTHS.map((width) => `${file(width)} ${width}w`).join(', '),
    egg: `/img/dofus/huevo-${name}.avif`,
  }
}
