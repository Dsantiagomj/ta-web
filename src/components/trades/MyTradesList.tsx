import { Face } from '@/components/board/Face'
import { dots } from '@/lib/text/dots'

import type { TradeEnv } from './env'
import { groupTrades, stateText } from './logic'
import { Failed, Loading, SideThumbs } from './parts'
import { tradeStrings as s } from './strings'

/** «Mis cambios»: los de todos los personajes, por lo que toca hacer. */
export function MyTradesList({ env }: { env: TradeEnv }) {
  const { mine, view, go } = env
  if (mine === null) return <Loading>{s.loading}</Loading>
  if (mine === 'error') return <Failed onRetry={env.changed} />
  if (mine.trades.length === 0) {
    return (
      <div className="empty empty--act tb-empty">
        <p>
          <b>{s.mine.none[0]}</b> {s.mine.none[1]}
        </p>
        <button type="button" className="tb-btn" onClick={() => go({ tab: 'people' })}>
          {s.mine.people}
        </button>
      </div>
    )
  }
  return (
    <>
      {groupTrades(mine.trades).map(([group, trades]) => (
        <section key={group} className="it-group" aria-label={s.mine.groups[group]}>
          <h3 className="it-gh">{s.mine.groups[group]}</h3>
          <ul className="tb-list" role="list">
            {trades.map((trade) => {
              const current = view.trade === trade.id
              const other = trade.me.id !== env.character.id
              return (
                <li
                  key={trade.id}
                  className="tb-ad"
                  data-open={current ? '' : undefined}
                  data-trade={trade.id}
                >
                  <div className="tb-ad__in">
                    <Face person={trade.person} size="md" />
                    <div className="tb-ad__x">
                      <p className="tb-ad__h">
                        <button
                          type="button"
                          className="tb-ad__t"
                          aria-current={current || undefined}
                          onClick={() => go({ trade: trade.id, counter: false, person: '' })}
                        >
                          {trade.person.name}
                        </button>
                        {trade.unread && <span className="tb-tag tb-tag--new">{s.mine.news}</span>}
                      </p>
                      <p className="tb-ad__s">
                        {dots([stateText(trade, mine.now), other && s.mine.with(trade.me.name)])}
                      </p>
                      <p className="it-sides">
                        <SideThumbs label={s.gets} side={trade.gets} souls={env.souls} />
                        <SideThumbs label={s.gives} side={trade.gives} souls={env.souls} />
                      </p>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
      {mine.more && <p className="tb-quiet it-pad">{s.mine.more}</p>}
    </>
  )
}
