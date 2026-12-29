// Dónde está cada zona en el mapamundi del juego. Sin imports: lo usan la isla del mapa y
// scripts/build-home-scenes.ts, que genera las imágenes con estas mismas medidas.

/** El mapamundi mide 10000 × 9664 unidades. */
export const WORLD = { width: 10_000, height: 9664 }

/** Dónde mira la cámara, por el ancla de la zona en /metalogros: [centro x, centro y, ancho que se ve]. */
export const WORLD_VIEWS: Record<string, readonly [number, number, number]> = {
  astrub: [6700, 4080, 2300],
  'isla-de-frigost': [1720, 2060, 4600],
  'archipielago-wabbit': [8210, 4480, 1900],
  'reino-de-amakna': [6780, 5480, 2900],
  sufokia: [7350, 6180, 2400],
  'isla-de-moon': [8770, 5320, 1700],
  'isla-de-pandala': [7980, 3440, 2300],
  'archipielago-de-valonia': [8700, 1000, 2500],
  sidimote: [5400, 5800, 3000],
}

/** Las zonas que en el juego tienen su propio mapa; `scale` es la de sus teselas. */
export const OWN_MAPS: Record<
  string,
  { world: number; width: number; height: number; scale: number }
> = {
  'dimensiones-divinas': { world: 14, width: 4750, height: 3904, scale: 0.5 },
  selocalipsis: { world: 19, width: 2500, height: 1904, scale: 0.75 },
  incarnam: { world: 2, width: 4750, height: 3904, scale: 0.5 },
}
