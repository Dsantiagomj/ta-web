// Dónde está cada zona de /metalogros en el mapamundi del juego, por su ancla. Medidas en unidades
// del mapa (./worlds en guides: 10000 × 9664), puestas a mano sobre el dibujo. Sin imports: lo usan
// el servidor, la isla y scripts/build-territories.ts.

/** Los pies de su personaje: [x, y]. */
export const ZONE_FEET: Record<string, readonly [number, number]> = {
  animatopia: [2000, 6680],
  'archipielago-de-las-escamas': [680, 5660],
  'archipielago-de-valonia': [8750, 1080],
  'archipielago-de-vulkania': [2960, 7200],
  'archipielago-wabbit': [8290, 4700],
  astrub: [6900, 3950],
  'atolon-de-los-poseidos': [9390, 2330],
  'bonta-y-brakmar': [4300, 2300],
  'bosque-malefico': [6480, 6260],
  'campamento-bworks-y-goblins': [6200, 4940],
  cania: [5550, 3250],
  'isla-de-frigost': [1700, 2000],
  'isla-de-moon': [8800, 5560],
  'isla-de-nawidad': [4160, 760],
  'isla-de-otomai': [2800, 5700],
  'isla-de-pandala': [8130, 3600],
  'montana-de-los-koalaks': [5250, 5400],
  picahari: [7420, 1950],
  'reino-de-amakna': [7270, 5420],
  sidimote: [4560, 6480],
  sufokia: [7650, 6420],
  // Las que en el juego tienen su propio mapa: portales en el mar del sur.
  'pesadilla-de-los-devastadores': [1450, 8330],
  incarnam: [2600, 8650],
  'dimensiones-divinas': [3750, 8330],
  selocalipsis: [4900, 8650],
  'isla-de-pazcuak': [6050, 8330],
}

/** Dónde mira la cámara al abrirla: [centro x, centro y, ancho que se ve]. */
export const ZONE_VIEWS: Record<string, readonly [number, number, number]> = {
  animatopia: [2000, 6510, 1100],
  'archipielago-de-las-escamas': [690, 5460, 1200],
  'archipielago-de-valonia': [8680, 1050, 2100],
  'archipielago-de-vulkania': [3000, 6980, 1400],
  'archipielago-wabbit': [8290, 4490, 1500],
  astrub: [6830, 3930, 1900],
  'atolon-de-los-poseidos': [9390, 2150, 1100],
  'bonta-y-brakmar': [4750, 4650, 6200],
  'bosque-malefico': [6340, 5860, 1300],
  'campamento-bworks-y-goblins': [6200, 5320, 1300],
  cania: [5300, 3250, 3500],
  'isla-de-frigost': [1720, 2060, 3300],
  'isla-de-moon': [8800, 5360, 1500],
  'isla-de-nawidad': [4150, 590, 1300],
  'isla-de-otomai': [2900, 5370, 1900],
  'isla-de-pandala': [8300, 3330, 1900],
  'montana-de-los-koalaks': [5540, 5170, 2100],
  picahari: [7390, 1760, 1500],
  'reino-de-amakna': [6500, 5370, 3300],
  sidimote: [4920, 5550, 2900],
  sufokia: [7650, 6300, 2200],
}

/** Y las dos ciudades, al elegir la tuya en Alineamiento. */
export const CITY_VIEWS: Record<'bonta' | 'brakmar', readonly [number, number, number]> = {
  bonta: [4270, 2200, 2300],
  brakmar: [4720, 6600, 2300],
}

/** Cómo se llama en el mapa la que no cabe con su nombre entero. */
export const ZONE_SHORT: Record<string, string> = {
  'archipielago-de-las-escamas': 'Las escamas',
  'archipielago-de-valonia': 'Valonia',
  'archipielago-de-vulkania': 'Vulkania',
  'archipielago-wabbit': 'Wabbit',
  'atolon-de-los-poseidos': 'Poseídos',
  'campamento-bworks-y-goblins': 'Bworks y goblins',
  'dimensiones-divinas': 'Dimensiones',
  'isla-de-frigost': 'Frigost',
  'isla-de-moon': 'Moon',
  'isla-de-nawidad': 'Nawidad',
  'isla-de-otomai': 'Otomai',
  'isla-de-pandala': 'Pandala',
  'isla-de-pazcuak': 'Pazcuak',
  'montana-de-los-koalaks': 'Koalaks',
  'pesadilla-de-los-devastadores': 'Devastadores',
  'reino-de-amakna': 'Amakna',
}

/** Los mundos (./worlds) de las que tienen su propio mapa. */
export const ZONE_WORLDS: Record<string, readonly number[]> = {
  'pesadilla-de-los-devastadores': [30],
  incarnam: [2],
  'dimensiones-divinas': [14, 15, 13, 16],
  selocalipsis: [19],
  'isla-de-pazcuak': [21],
}
