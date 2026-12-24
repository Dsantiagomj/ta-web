import { soulCount } from '@/lib/checklists/progress/souls'

import type { TradeEnv } from './env'
import { amountsOf, isLive, totalOf } from './logic'
import { placeText, SoulArt } from './parts'
import { byRare } from './souls'
import { tradeStrings } from './strings'
import { previousOf } from './trade-logic'
import { tradeDetailStrings as s } from './trade-strings'
import type { Side, Soul, TradeDetail } from './types'

/** Un lado de un cambio. Mientras se decide, lo que cambió con la última contraoferta va delante. */
export function TradeSide({ env, trade, side }: { env: TradeEnv; trade: TradeDetail; side: Side }) {
  const { souls, progress, character } = env
  const now = amountsOf(trade[side])
  const previous = previousOf(trade)
  const was = previous && amountsOf(previous[side])
  const moved = ({ id }: Soul) => was !== null && was[id] !== now[id]
  const soulOf = (id: string) => souls.get(Number(id))

  const noteOf = (soul: Soul): string => {
    if (trade.missing[side].includes(soul.id)) {
      return side === 'gets' ? s.side.theyMiss(trade.person.name) : s.side.youMiss
    }
    if (moved(soul)) return was?.[soul.id] ? s.side.was(was[soul.id]!) : s.side.added
    // Lo que se tiene se sabe del personaje activo: de otro, solo dónde sale el alma.
    if (side === 'gets' && isLive(trade) && trade.me.id === character.id) {
      return soulCount(progress, soul.id) > 0 ? s.side.have : s.side.miss
    }
    return placeText(soul)
  }

  const kept = Object.keys(now)
    .map(soulOf)
    .sort((a, b) => Number(moved(b)) - Number(moved(a)) || byRare(a, b))
  const gone = Object.keys(was ?? {})
    .map(soulOf)
    .filter(({ id }) => !now[id])
  const title = side === 'gets' ? tradeStrings.gets : tradeStrings.gives
  return (
    <section className="it-pick" aria-label={title}>
      <h3 className="it-h">
        {title}
        <small>{s.side.souls(totalOf(now))}</small>
      </h3>
      <ul className="it-rows" role="list">
        {kept.map((soul) => (
          <li
            key={soul.id}
            className="it-row"
            data-bad={trade.missing[side].includes(soul.id) ? '' : undefined}
            data-new={moved(soul) ? '' : undefined}
          >
            <SoulArt soul={soul} />
            <p>
              <b>{soul.name}</b>
              <span>{noteOf(soul)}</span>
            </p>
            <b className="it-x">
              <span aria-hidden="true">{s.side.times(now[soul.id]!)}</span>
              <span className="sr-only">{s.side.timesLabel(now[soul.id]!)}</span>
            </b>
          </li>
        ))}
        {gone.map((soul) => (
          <li key={soul.id} className="it-row" data-gone="">
            <SoulArt soul={soul} />
            <p>
              <b>
                <s>{soul.name}</s>
              </b>
              <span>{s.side.gone}</span>
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}
