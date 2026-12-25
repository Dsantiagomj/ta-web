import { StaticImg } from '@/components/site/StaticImg'
import type { Game } from '@/lib/games/rules'

const ART = '/img/juegos'
const CARD_SIZES = '(min-width: 52rem) 50vw, 100vw'
const captures = (type: 'avif' | 'webp') =>
  [480, 800, 1200].map((width) => `${ART}/mapa-${width}.${type} ${width}w`).join(', ')

/** El dibujo de un juego. */
export function GameArt({ game }: { game: Game }) {
  if (game === 'monstruo') {
    return <StaticImg data-pixels src={`${ART}/monstruo.png`} width={16} height={16} />
  }
  return (
    <picture>
      <source type="image/avif" srcSet={captures('avif')} sizes={CARD_SIZES} />
      <StaticImg
        src={`${ART}/mapa-800.webp`}
        srcSet={captures('webp')}
        sizes={CARD_SIZES}
        width={1200}
        height={572}
        fetchPriority="high"
      />
    </picture>
  )
}
