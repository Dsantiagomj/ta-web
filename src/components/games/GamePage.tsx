import { GAMES_PATH } from '@/lib/games/path'
import type { Game } from '@/lib/games/rules'

import { GameArt } from './GameArt'
import { GameEntry } from './GameEntry'
import './games.css'
import { gamePageStrings as page } from './page-strings'
import { gameStrings as s } from './strings'

/** /juegos/mapa y /juegos/monstruo: cómo se juega y, al elegir, la partida. */
export function GamePage({ game, media }: { game: Game; media: string }) {
  return (
    <main className="jg" id="contenido" data-section="juegos">
      <GameEntry
        game={game}
        media={media}
        art={
          <div className="jg-art">
            <GameArt game={game} />
          </div>
        }
      >
        <a className="jg-back" href={GAMES_PATH}>
          {s.all}
        </a>
        <h1>{s.name[game]}</h1>
        <p className="jg-lead">
          {page.what[game]} {page.rounds}
        </p>
      </GameEntry>
    </main>
  )
}
