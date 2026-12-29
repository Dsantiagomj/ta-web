// El arte de las escenas de la portada (scripts/build-home-scenes.ts), con el tamaño de cada
// archivo para reservar su sitio. Solo AVIF: es arte decorativo, debajo de la primera pantalla.

import { WELL_READ, type WellReadSlug } from './well-read'
import { OWN_MAPS, WORLD_VIEWS } from './world/views'
import { WORLD_ZONES } from './world/zones'

export interface SceneArt {
  src: string
  width: number
  height: number
  srcSet?: string
}

const file = (name: string) => `/img/inicio/${name}.avif`

/** Dos anchos del mismo dibujo; `height` es el del grande. */
function wide(name: string, small: number, big: number, height: number): SceneArt {
  return {
    src: file(`${name}-${big}`),
    width: big,
    height,
    srcSet: `${file(`${name}-${small}`)} ${small}w, ${file(`${name}-${big}`)} ${big}w`,
  }
}

const LANDSCAPES = [
  'submar',
  'silvestre',
  'astrub',
  'frigost',
  'otomai',
  'xelorium',
  'feria',
  'anutropia',
  'pandala',
  'isla-otomai',
  'kerubim',
  'torre',
  'santuario',
] as const
export type Landscape = (typeof LANDSCAPES)[number]

/** Un fondo de zona del juego, para detrás de una sección. */
export const landscape = (name: Landscape) => wide(`paisaje-${name}`, 800, 1600, 771)

/** Los personajes del juego, recortados: [ancho, alto]. */
const NPCS = {
  chamanguino: [431, 680],
  chonayu: [515, 680],
  'chonayu-izquierda': [515, 680],
  crunchidor: [567, 680],
  fallanster: [434, 720],
  'fallanster-izquierda': [410, 680],
  fuego: [460, 680],
  ganymed: [480, 492],
  gurlo: [571, 680],
  kerubim: [615, 680],
  kontatras: [262, 680],
  morsaguino: [535, 680],
  nidas: [404, 680],
  otomai: [370, 680],
  pandarin: [722, 680],
  silvosse: [561, 680],
  surivitna: [493, 680],
  trool: [595, 680],
  tsumani: [566, 680],
  xelor: [349, 680],
} as const
export type Npc = keyof typeof NPCS

export const npc = (name: Npc): SceneArt => {
  const [width, height] = NPCS[name]
  return { src: file(`pnj-${name}`), width, height }
}

/** Los mapas donde pasa cada escena de «Herramientas para jugar»: [chico, grande, alto]. */
const PLACES = {
  morsaguino: [800, 1400, 860],
  feria: [800, 1400, 769],
  otomai: [800, 1400, 743],
  tienda: [800, 1400, 922],
  nidas: [900, 1600, 800],
  'entrada-guino': [800, 1400, 654],
  'paso-1': [800, 1400, 760],
  'paso-2': [800, 1400, 760],
  'paso-3': [800, 1400, 858],
  'paso-4': [800, 1400, 923],
  'paso-5': [800, 1400, 849],
  'paso-6': [800, 1400, 760],
  'paso-7': [800, 1400, 743],
  'paso-8': [800, 1400, 838],
} as const
export type Place = keyof typeof PLACES

export const placeArt = (name: Place) => {
  const [small, big, height] = PLACES[name]
  return wide(`lugar-${name}`, small, big, height)
}

/** Las clases de Dofus 3 de las escenas: [ancho, alto] de la figura quieta. */
const CLASSES = {
  'torrente-arcano': [131, 414],
  hipermaga: [291, 444],
  sram: [310, 480],
  xelor: [291, 420],
} as const
export type SceneClass = keyof typeof CLASSES

export const classArt = (name: SceneClass): SceneArt => {
  const [width, height] = CLASSES[name]
  return { src: file(`clase-${name}`), width, height }
}

/** El bucle animado de una clase; su isla lo pone mientras la escena corre. */
export const classLoop = (name: SceneClass) => ({
  'data-live': `/img/inicio/clase-${name}-viva.webp`,
  'data-live-small': `/img/inicio/clase-${name}-viva-chica.webp`,
})

/**
 * Torrente-Arcano en el hero, que se ve mucho más grande que en las escenas: su figura al doble de tamaño, y su
 * bucle, que da dos vueltas y se para solo (scripts/build-home-mage.ts).
 */
export const heroMage: SceneArt = { src: file('torrente-arcano'), width: 323, height: 992 }
export const heroLoop = {
  'data-breath': '/img/inicio/torrente-arcano-respira.webp',
  'data-breath-small': '/img/inicio/torrente-arcano-respira-chica.webp',
}

/** El Templo Celeste, detrás del hipermago del hero, y el sitio que pinta cada carta. */
export const temple = wide('templo', 900, 1710, 912)
export const templePhone: SceneArt = { src: file('templo-movil'), width: 900, height: 480 }
/** La plaza del zaap de Astrub, detrás de las cartas del pie (scripts/build-site-places.ts). */
export const zaapArt = wide('zaap', 1000, 1910, 905)
const CARDS = [
  'lineup',
  'planner',
  'games',
  'board',
  'overlay',
  'trades',
  'import',
  'world',
  // Las dos que solo salen en el pie (scripts/build-site-places.ts).
  'dofus',
  'almanax',
] as const
export const cardArt = (card: (typeof CARDS)[number]): SceneArt => ({
  src: file(`carta-${card}`),
  width: 380,
  height: 528,
})

/** El sitio de cada misión muy leída del hero, al doble de como se ve (.ask-rec__art). */
export const wellReadArt = (slug: WellReadSlug): SceneArt => ({
  src: file(`leida-${slug}`),
  width: 200,
  height: 168,
})

/** Las capturas de «El receptáculo de los Dofus», la guía de los ejemplos: su alto a 800. */
const SHOTS = { receptaculo: 564, taberna: 468 } as const
export type GuideShot = keyof typeof SHOTS

export const guideShot = (name: GuideShot) => wide(`guia-${name}`, 480, 800, SHOTS[name])

/** Las recompensas de «El receptáculo de los Dofus». */
export const REWARDS = [164661, 164662, 164663, 164659, 164660].map((id): SceneArt => ({
  src: file(`item-${id}-64`),
  width: 64,
  height: 64,
}))

/** Lo que hace falta en la guía de «Juega con Premium»: la zanahowia. */
export const NEED: SceneArt = { src: file('item-361-64'), width: 64, height: 64 }

/** El mapamundi y, de cerca, cada zona; las que en el juego tienen su mapa, el suyo. */
export const worldArt = wide('mundo', 1200, 2400, 2320)
export const zoneArt = (anchor: string): SceneArt => ({
  src: file(`zona-${anchor}`),
  width: 1760,
  height: 1131,
})
export const ownMapArt = (anchor: string) =>
  wide(`propio-${anchor}`, 900, 1600, anchor === 'selocalipsis' ? 1219 : 1315)
export const zoneThumb = (anchor: string): SceneArt => ({
  src: file(`mini-${anchor}`),
  width: 280,
  height: 174,
})

/** Todo lo que este módulo nombra, para comprobar que existe con su tamaño. */
export const SCENE_ART = [
  temple,
  templePhone,
  zaapArt,
  heroMage,
  ...CARDS.map(cardArt),
  ...WELL_READ.map(({ slug }) => wellReadArt(slug)),
  ...LANDSCAPES.map(landscape),
  ...(Object.keys(NPCS) as Npc[]).map(npc),
  ...(Object.keys(PLACES) as Place[]).map(placeArt),
  ...(Object.keys(CLASSES) as SceneClass[]).map(classArt),
  ...(Object.keys(SHOTS) as GuideShot[]).map(guideShot),
  ...REWARDS,
  NEED,
  worldArt,
  ...Object.keys(WORLD_VIEWS).map(zoneArt),
  ...Object.keys(OWN_MAPS).map(ownMapArt),
  ...WORLD_ZONES.map(({ anchor }) => zoneThumb(anchor)),
]
