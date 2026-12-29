// El arte de las escenas de la portada (scripts/build-home-scenes.ts), con el tamaño de cada
// archivo para reservar su sitio. Solo AVIF: es arte decorativo, debajo de la primera pantalla.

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

/** Todo lo que este módulo nombra, para comprobar que existe con su tamaño. */
export const SCENE_ART = [...LANDSCAPES.map(landscape), ...(Object.keys(NPCS) as Npc[]).map(npc)]
