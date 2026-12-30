// De qué zona de /metalogros es un sitio o una misión del juego, con los IDs de DofusDB. Sin imports: lo
// usan el índice (metalogros.ts), para las guías que no están en ningún logro, y el script de los
// contornos (scripts/build-territories.ts).

/** Las áreas del juego de cada zona de Torre. */
export const ZONE_AREAS: Record<string, readonly number[]> = {
  animatopia: [62],
  'archipielago-de-las-escamas': [69],
  'archipielago-de-valonia': [93],
  'archipielago-de-vulkania': [50],
  'archipielago-wabbit': [1],
  astrub: [18],
  'atolon-de-los-poseidos': [86],
  'bonta-y-brakmar': [7, 11],
  'bosque-malefico': [92],
  cania: [8],
  'dimensiones-divinas': [57],
  incarnam: [45],
  'isla-de-frigost': [48, 49],
  'isla-de-moon': [2],
  'isla-de-nawidad': [42],
  'isla-de-otomai': [46],
  'isla-de-pandala': [78, 79],
  'la-fuente': [104],
  'montana-de-los-koalaks': [28],
  picahari: [61],
  'reino-de-amakna': [0, 6],
  sidimote: [12],
  sufokia: [5],
}

/** Las subzonas que Torre separa de su área. */
export const ZONE_SUBAREAS: Record<string, readonly number[]> = {
  'bosque-malefico': [22],
  'campamento-bworks-y-goblins': [8, 276, 277],
}

/** Las misiones de una temporada son de ella, empiecen donde empiecen: su categoría del juego. */
const SEASONS: Record<number, string> = {
  26: 'isla-de-nawidad',
  29: 'archipielago-de-vulkania',
  44: 'isla-de-pazcuak',
}

/** La categoría del juego, para las que no dicen dónde empiezan. */
const CATEGORIES: Record<number, string> = {
  3: 'astrub',
  5: 'cania',
  7: 'archipielago-wabbit',
  9: 'bonta-y-brakmar',
  10: 'bonta-y-brakmar',
  11: 'isla-de-pandala',
  13: 'montana-de-los-koalaks',
  19: 'incarnam',
  21: 'isla-de-otomai',
  24: 'incarnam',
  27: 'isla-de-frigost',
  30: 'sufokia',
  39: 'picahari',
  41: 'sidimote',
  53: 'archipielago-de-valonia',
  55: 'reino-de-amakna',
  59: 'la-fuente',
}

const byId = (zones: Record<string, readonly number[]>) =>
  new Map(Object.entries(zones).flatMap(([zone, ids]) => ids.map((id) => [id, zone] as const)))
const OF_AREA = byId(ZONE_AREAS)
const OF_SUBAREA = byId(ZONE_SUBAREAS)

/** Lo que dice el juego de dónde es una misión. */
export interface QuestPlace {
  category?: number | null
  subArea?: number | null
  area?: number | null
}

/** Su zona; ninguna si el juego no lo dice o si Torre no tiene esa zona. */
export const zoneOfQuest = ({ category, subArea, area }: QuestPlace): string | undefined =>
  SEASONS[category ?? -1] ??
  OF_SUBAREA.get(subArea ?? -1) ??
  OF_AREA.get(area ?? -1) ??
  CATEGORIES[category ?? -1]
