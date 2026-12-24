import { StaticImg } from '@/components/site/StaticImg'
import { GAMES_PATH } from '@/lib/games/path'
import { GAMES, type Game } from '@/lib/games/rules'

import { Choices } from './Choices'
import { GameEntry } from './GameEntry'
import './games.css'
import { Ranking } from './Ranking'
import { gameStrings as s } from './strings'

const ART = '/img/juegos'
const CARD_SIZES = '(min-width: 52rem) 50vw, 100vw'
const captures = (type: 'avif' | 'webp') =>
  [480, 800, 1200].map((width) => `${ART}/mapa-${width}.${type} ${width}w`).join(', ')

function Art({ game }: { game: Game }) {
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

/** /juegos: los dos juegos, con el reto de hoy y la partida libre (DESIGN.md, Games). */
export function GamesPage() {
  return (
    <main className="jg" id="contenido" data-section="juegos">
      <h1>{s.title}</h1>
      <p className="jg-lead">{s.lead}</p>
      <div className="jg-hub">
        {GAMES.map((game) => (
          <section className="jg-card" key={game} aria-labelledby={`jg-${game}`}>
            <div className="jg-art">
              <Art game={game} />
            </div>
            <div className="jg-card__body">
              <h2 id={`jg-${game}`}>{s.name[game]}</h2>
              <p>{s.what[game]}</p>
              <Choices game={game} />
            </div>
          </section>
        ))}
      </div>
      <Ranking />
    </main>
  )
}

/** /juegos/mapa y /juegos/monstruo: cómo se juega y, al elegir, la partida. */
export function GamePage({ game, media }: { game: Game; media: string }) {
  return (
    <main className="jg" id="contenido" data-section="juegos">
      <GameEntry
        game={game}
        media={media}
        art={
          <div className="jg-art">
            <Art game={game} />
          </div>
        }
      >
        <a className="jg-back" href={GAMES_PATH}>
          {s.all}
        </a>
        <h1>{s.name[game]}</h1>
        <p className="jg-lead">
          {s.what[game]} {s.rounds}
        </p>
      </GameEntry>
    </main>
  )
}
