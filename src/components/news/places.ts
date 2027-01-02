import { landscape, placeArt, type SceneArt } from '@/components/home/scene-art'
import type { NewsPlace } from '@/lib/news/news'

/** El sitio del juego de cada parte de la web: el mismo que la presenta en la portada y el menú. */
export const NEWS_PLACES: Record<NewsPlace, SceneArt> = {
  account: landscape('kerubim'),
  achievements: landscape('astrub'),
  almanax: landscape('santuario'),
  board: placeArt('nidas'),
  checklists: landscape('pandala'),
  games: placeArt('feria'),
  gift: placeArt('entrada-guino'),
  guides: landscape('torre'),
  import: placeArt('tienda'),
  ocre: placeArt('otomai'),
  overlay: placeArt('paso-5'),
  planner: placeArt('morsaguino'),
}

/** El mismo sitio en pequeño, para una tarjeta: solo el archivo chico. */
export function smallPlace(place: NewsPlace): SceneArt {
  const { src, width, height, srcSet } = NEWS_PLACES[place]
  const [, small, size] = /^(\S+) (\d+)w/.exec(srcSet ?? '') ?? []
  return small && size
    ? { src: small, width: Number(size), height: Math.round((height * Number(size)) / width) }
    : { src, width, height }
}

/** El kwak de viento que reparte las novedades (scripts/build-page-scenes.ts) y su carta. */
export const NEWS_ART = {
  kwak: { src: '/img/paginas/kwak.webp', width: 469, height: 720 },
  letter: { src: '/img/entrar/carta.avif', width: 128, height: 128 },
} satisfies Record<string, SceneArt>
