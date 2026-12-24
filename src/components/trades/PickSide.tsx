import { useId, useRef, useState, type ReactNode } from 'react'

import { SEARCH, Stroke } from '@/components/board/icons'
import { SearchBox } from '@/components/board/SearchBox'
import { Disclosure } from '@/components/ui/Disclosure'
import { MAX_SOULS_PER_SIDE } from '@/lib/trades/limits'
import { dots } from '@/lib/text/dots'

import { offerFormStrings as s } from './form-strings'
import type { Amounts } from './logic'
import type { Options } from './offer-options'
import { placeText, SoulArt, Stepper } from './parts'
import { findSouls, type Souls } from './souls'
import { tradeStrings } from './strings'
import type { Side, Soul } from './types'

// Un lado de una oferta: lo que se puede elegir, con lo que sirve delante.

/** Las que se ven sin pedir más. */
const SHOWN = 6
/** Con más que estas, un buscador. */
const SEARCHABLE = 12

const PLUS = 'M12 5v14M5 12h14'
const CHECK = 'm5 12.5 4.5 4.5L19 7.5'

function Row({
  soul,
  note,
  most,
  amount,
  onAmount,
}: {
  soul: Soul
  note: ReactNode
  most: number
  amount: number
  onAmount: (amount: number) => void
}) {
  const item = useRef<HTMLLIElement>(null)
  const change = (next: number) => {
    onAmount(next)
    // «+» y el contador se cambian uno por otro: el foco sigue en la fila.
    requestAnimationFrame(() => {
      if (item.current?.contains(document.activeElement)) return
      ;[...(item.current?.querySelectorAll('button') ?? [])].at(-1)?.focus({ preventScroll: true })
    })
  }
  return (
    <li ref={item} className="it-row" data-on={amount > 0 ? '' : undefined}>
      <SoulArt soul={soul} />
      <p>
        <b>{soul.name}</b>
        {note}
      </p>
      {amount > 0 && most > 1 ? (
        <Stepper
          label={s.howMany(soul.name)}
          less={s.less}
          more={s.more}
          value={amount}
          min={0}
          max={most}
          onChange={change}
        />
      ) : (
        <button
          type="button"
          className="it-plus"
          aria-label={amount > 0 ? s.remove(soul.name) : s.add(soul.name)}
          data-on={amount > 0 ? '' : undefined}
          onClick={() => change(amount > 0 ? 0 : 1)}
        >
          <Stroke d={amount > 0 ? CHECK : PLUS} />
        </button>
      )}
    </li>
  )
}

export function PickSide({
  side,
  name,
  premium,
  souls,
  options: { max, good, blind },
  chosen,
  was,
  onAmount,
}: {
  side: Side
  /** De la otra persona. */
  name: string
  premium: boolean
  souls: Souls
  options: Options
  chosen: Amounts
  /** Lo que decía la oferta que se contesta. */
  was: Amounts | null
  onAmount: (id: number, amount: number) => void
}) {
  const id = useId()
  const [text, setText] = useState('')
  const [all, setAll] = useState(false)
  // Lo elegido va arriba al llegar; al tocarlo después, cada fila se queda en su sitio.
  const [first] = useState(() => new Set(Object.keys(chosen).map(Number)))

  const free = side === 'gives' && !premium
  const offered = souls.list.filter((soul) => (max[soul.id] ?? 0) > 0)
  const found = findSouls(offered, text)
  const useful = found
    .filter((soul) => good.has(soul.id) || first.has(soul.id))
    .sort((a, b) => Number(first.has(b.id)) - Number(first.has(a.id)))
  const rest = found.filter((soul) => !useful.includes(soul))
  const cut = Math.max(SHOWN, first.size)
  const shown = all || text ? useful : useful.slice(0, cut)

  const noteOf = (soul: Soul) => {
    const most = max[soul.id] ?? 0
    const amount = chosen[soul.id] ?? 0
    const before = was?.[soul.id] ?? 0
    const what = side === 'gets' ? most > 1 && s.offers(most) : premium && s.spare(most)
    const where = what
      ? dots([what, soul.level !== null && tradeStrings.level(soul.level)])
      : placeText(soul)
    const changed =
      was &&
      amount !== before &&
      (!before ? s.was.added : amount ? s.was.some(before) : s.was.removed)
    return (
      <span>
        {where}
        {changed && (
          <>
            {where && '\u00a0· '}
            <em>{changed}</em>
          </>
        )}
      </span>
    )
  }

  const row = (soul: Soul) => (
    <Row
      key={soul.id}
      soul={soul}
      note={noteOf(soul)}
      most={max[soul.id] ?? 0}
      amount={chosen[soul.id] ?? 0}
      onAmount={(amount) => onAmount(soul.id, amount)}
    />
  )
  const rows = (list: Soul[]) => (
    <ul className="it-rows" role="list">
      {list.map(row)}
    </ul>
  )

  const title = side === 'gets' ? tradeStrings.gets : tradeStrings.gives
  const restTitle = side === 'gets' ? s.rest.gets : s.rest.gives(name)
  return (
    <section className="it-pick" aria-label={title}>
      <h3 className="it-h">
        {title}
        <small>
          {side === 'gets' ? s.from.gets(name) : s.from.gives[premium ? 'premium' : 'free']}
        </small>
      </h3>
      {offered.length > SEARCHABLE && (
        <>
          <label className="sr-only" htmlFor={id}>
            {s.find}
          </label>
          <SearchBox id={id} icon={SEARCH} placeholder={s.find} onSearch={setText} />
        </>
      )}
      {useful.length > 0 ? (
        <>
          <p className="it-sub">
            {side === 'gets'
              ? s.good.gets
              : free
                ? s.marked
                : blind
                  ? s.spares
                  : s.good.gives(name)}
          </p>
          {rows(shown)}
        </>
      ) : (
        !text && (
          <p className="tb-quiet">
            {s.noGood[side === 'gets' ? 'gets' : free ? 'free' : blind ? 'blind' : 'gives']}
          </p>
        )
      )}
      {shown.length < useful.length && (
        <div>
          <button type="button" className="tb-btn" onClick={() => setAll(true)}>
            {s.see}
          </button>
        </div>
      )}
      {rest.length > 0 &&
        (text ? (
          <>
            <p className="it-sub">{restTitle}</p>
            {rows(rest)}
          </>
        ) : (
          <Disclosure summary={restTitle} summaryClassName="it-more">
            {rows(rest)}
          </Disclosure>
        ))}
      {text && found.length === 0 && <p className="tb-quiet">{s.noName}</p>}
      {Object.keys(chosen).length >= MAX_SOULS_PER_SIDE && (
        <p className="tb-quiet">{s.full(MAX_SOULS_PER_SIDE)}</p>
      )}
    </section>
  )
}
