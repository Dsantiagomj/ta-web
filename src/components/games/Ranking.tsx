'use client'

import { StaticImg } from '@/components/site/StaticImg'
import { Button } from '@/components/ui/Button'
import type { Ladder, LadderRow } from '@/lib/games/protocol'
import { GAMES } from '@/lib/games/rules'

import { JoinLadder } from './JoinLadder'
import { gameStrings as s, monthText, points } from './strings'
import { loadLadder, useLadder } from './use-ladder'

/** La clasificación del mes de cada juego, debajo de los dos. */
export function Ranking() {
  const { at, ladder } = useLadder()
  if (at === 'off') return null
  return (
    <section className="jg-ranking" id="clasificacion" aria-labelledby="jg-ranking">
      <h2 id="jg-ranking">{s.ranking.title}</h2>
      <p className="jg-lead">{s.ranking.lead}</p>
      {ladder ? (
        <Tables ladder={ladder} />
      ) : at === 'failed' ? (
        <div className="jg-ranking__wait" role="alert">
          <p className="jg-note">{s.ranking.failed}</p>
          <Button variant="secondary" onClick={() => void loadLadder()}>
            {s.retry}
          </Button>
        </div>
      ) : (
        <p className="jg-ranking__wait jg-wait" role="status">
          {s.ranking.loading}
        </p>
      )}
    </section>
  )
}

function Tables({ ladder }: { ladder: Ladder }) {
  return (
    <div className="jg-in">
      <JoinLadder me={ladder.me} />
      <div className="jg-ranking__games">
        {GAMES.map((game) => {
          const rows = ladder.games[game]
          return (
            <div key={game}>
              <h3>{s.name[game]}</h3>
              {rows.length === 0 ? (
                <p className="jg-note">{s.ranking.empty(monthText(ladder.month))}</p>
              ) : (
                <ol role="list">
                  {rows.map((row, line) => (
                    <Line key={line} row={row} />
                  ))}
                </ol>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function Line({ row }: { row: LadderRow }) {
  return (
    <li data-mine={row.mine}>
      <span className="jg-ranking__place">{s.ranking.place(row.place)}</span>
      <span className="jg-ranking__head" aria-hidden="true">
        {row.head ? (
          <StaticImg src={row.head} width={64} height={64} loading="lazy" />
        ) : (
          [...row.name][0]?.toUpperCase()
        )}
      </span>
      <span className="jg-ranking__who">
        <strong>
          {row.name}
          {row.mine && <span> {s.ranking.you}</span>}
        </strong>
        <small>{s.ranking.detail(row.server, row.days)}</small>
      </span>
      <em>
        {points(row.points)}
        <span className="sr-only"> {s.ranking.points}</span>
      </em>
    </li>
  )
}
