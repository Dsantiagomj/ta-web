import { Face } from '@/components/board/Face'
import { SideThumbs, SoulArt } from '@/components/trades/parts'
import { tradeStrings as t } from '@/components/trades/strings'

import { SAMPLE_SOULS, SAMPLE_TRADES } from './sample-data'
import { SampleDetail, SampleTalk, SampleWindow } from './SampleWindow'
import { communityStrings } from './strings'

const s = communityStrings.trades.sample
const sideOf = (ids: number[]) => ids.map((monsterId) => ({ monsterId, quantity: 1 }))
const labelOf = (ids: number[], { one, many }: { one: string; many: string }) =>
  ids.length === 1 ? one : many

const Side = ({ title, ids, note }: { title: string; ids: number[]; note: string }) => (
  <section className="it-pick" aria-label={title}>
    <h4 className="it-h">{title}</h4>
    <ul className="it-rows" role="list">
      {ids.map((id) => (
        <li key={id} className="it-row">
          <SoulArt soul={SAMPLE_SOULS.get(id)} />
          <p>
            <b>{SAMPLE_SOULS.get(id).name}</b>
            <span>{note}</span>
          </p>
        </li>
      ))}
    </ul>
  </section>
)

/** Los intercambios de ejemplo, con las piezas de los de verdad (People, Trade). */
export function TradesSample() {
  return (
    <SampleWindow
      label={s.label}
      note={s.note}
      list={
        <>
          <h3 className="it-gh">{t.people.groups.both}</h3>
          <ul className="tb-list" role="list">
            {SAMPLE_TRADES.map(({ who, gets, gives }, i) => (
              <li
                key={who.id}
                className="tb-ad"
                data-post={who.id}
                data-open={i === 0 ? '' : undefined}
              >
                <div className="tb-ad__in">
                  <Face person={who} size="md" />
                  <div className="tb-ad__x">
                    <p className="tb-ad__h">
                      <button
                        type="button"
                        className="tb-ad__t"
                        aria-current={i === 0 || undefined}
                      >
                        {who.name}
                      </button>
                    </p>
                    <p className="tb-ad__s">{t.seen.today}</p>
                    <p className="it-sides">
                      <SideThumbs
                        label={labelOf(gets, t.people.youLack)}
                        side={sideOf(gets)}
                        souls={SAMPLE_SOULS}
                      />
                      <SideThumbs
                        label={labelOf(gives, t.people.theyLack)}
                        side={sideOf(gives)}
                        souls={SAMPLE_SOULS}
                      />
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </>
      }
    >
      {SAMPLE_TRADES.map(({ who, gets, gives, talk }, i) => (
        <SampleDetail key={who.id} id={who.id} first={i === 0}>
          <div className="it-who">
            <Face person={who} size="md" />
            <div>
              <h3 className="tb-th__t" tabIndex={-1}>
                {s.with(who.name)}
              </h3>
              <p>{s.server}</p>
            </div>
          </div>
          <div className="it-two">
            <Side title={t.gets} ids={gets} note={t.people.miss} />
            <Side title={t.gives} ids={gives} note={s.spare} />
          </div>
          <SampleTalk messages={[talk]} />
        </SampleDetail>
      ))}
    </SampleWindow>
  )
}
