import { GAMES } from '@/lib/games/rules'

import { Choices } from './Choices'
import { GameArt } from './GameArt'
import './games.css'
import { gamePageStrings as page } from './page-strings'
import { Ranking } from './Ranking'
import { gameStrings as s } from './strings'

/** /juegos: los dos juegos, con el reto de hoy y la partida libre (DESIGN.md, Games). */
export function GamesPage() {
  return (
    <main className="jg" id="contenido" data-section="juegos">
      <h1>{page.title}</h1>
      <p className="jg-lead">{page.lead}</p>
      <div className="jg-hub">
        {GAMES.map((game) => (
          <section className="jg-card" key={game} aria-labelledby={`jg-${game}`}>
            <div className="jg-art">
              <GameArt game={game} />
            </div>
            <div className="jg-card__body">
              <h2 id={`jg-${game}`}>{s.name[game]}</h2>
              <p>{page.what[game]}</p>
              <Choices game={game} />
            </div>
          </section>
        ))}
      </div>
      <Ranking />
    </main>
  )
}
