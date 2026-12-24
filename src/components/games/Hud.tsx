import { type Game, ROUND_SECONDS } from '@/lib/games/rules'

import { playStrings as p } from './play-strings'
import { gameStrings as s, points } from './strings'
import { clockText } from './use-clock'

const LAST_SECONDS = 10

/** Lo que se sabe de la partida mientras se juega: la ronda, el tiempo y los puntos. */
export function Hud(props: { game: Game; at: number; elapsed: number; total: number }) {
  const { game, at, elapsed, total } = props
  const left = ROUND_SECONDS[game] - elapsed
  return (
    <div className="jg-hud">
      <h1>{s.name[game]}</h1>
      <dl>
        <div>
          <dt>{p.round[game]}</dt>
          <dd>{p.of(at)}</dd>
        </div>
        <div>
          <dt>{p.time}</dt>
          <dd className="jg-hud__time" data-low={left <= LAST_SECONDS || undefined}>
            {clockText(left)}
          </dd>
        </div>
        <div>
          <dt>{p.score}</dt>
          <dd>{points(total)}</dd>
        </div>
      </dl>
    </div>
  )
}
