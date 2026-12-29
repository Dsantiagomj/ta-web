// El arte de la escena de /entrar (public/img/entrar, scripts/build-entrar-art.ts) y el que ya
// tenía la portada (public/img/inicio).
import type { ArrivalName, SceneName } from './scene-state'

export interface PlaceArt {
  src: string
  srcSet: string
  width: number
  height: number
}
export interface FigureArt {
  src: string
  /** De espaldas al formulario; solo la tienen los que ven escribir una contraseña. */
  back?: string
  width: number
  height: number
}

const place = (name: string, small: number, width: number, height: number): PlaceArt => ({
  src: `/img/${name}-${width}.avif`,
  srcSet: `/img/${name}-${small}.avif ${small}w, /img/${name}-${width}.avif ${width}w`,
  width,
  height,
})
const figure = (name: string, width: number, turns = false): FigureArt => ({
  src: `/img/entrar/${name}-izquierda.avif`,
  back: turns ? `/img/entrar/${name}-derecha.avif` : undefined,
  width,
  height: 760,
})

export const SCENE_ART: Record<SceneName, { place: PlaceArt; figure: FigureArt }> = {
  gate: { place: place('entrar/porton', 900, 1910, 905), figure: figure('guardia', 351, true) },
  temple: { place: place('entrar/templo', 900, 1910, 905), figure: figure('ganymed', 741, true) },
  mailbox: { place: place('entrar/buzon', 900, 1910, 905), figure: figure('tofu', 631) },
  keys: { place: place('entrar/llaves', 720, 1080, 800), figure: figure('amo', 563, true) },
}

/** Los tres sitios de la portada y la taberna, donde espera Torrente-Arcano. */
export const ARRIVAL_ART: Record<ArrivalName, { place: PlaceArt; figure: FigureArt | null }> = {
  tavern: { place: place('entrar/taberna', 900, 1490, 850), figure: null },
  nidas: { place: place('inicio/lugar-nidas', 900, 1600, 800), figure: figure('nidas', 526) },
  fair: { place: place('inicio/lugar-feria', 800, 1400, 769), figure: figure('trool', 665) },
  otomai: { place: place('inicio/lugar-otomai', 800, 1400, 743), figure: figure('otomai', 413) },
}

export const LETTER = '/img/entrar/carta.avif'
export const PATRONS = [
  { src: '/img/entrar/cliente-1-derecha.avif', width: 354, height: 760 },
  { src: '/img/entrar/cliente-2-izquierda.avif', width: 776, height: 760 },
]
/** Torrente-Arcano, que respira; con movimiento reducido, quieto. */
export const TORRENTE = {
  src: '/img/inicio/torrente-arcano-respira-chica.webp',
  still: '/img/inicio/torrente-arcano.avif',
  width: 157,
  height: 480,
}
