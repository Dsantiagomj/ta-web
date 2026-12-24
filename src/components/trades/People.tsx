import { useId, useState, type ReactNode } from 'react'

import { Face } from '@/components/board/Face'
import { SEARCH } from '@/components/board/icons'
import { SearchBox } from '@/components/board/SearchBox'
import { soulCount } from '@/lib/checklists/progress/souls'
import { dots } from '@/lib/text/dots'

import type { TradeEnv } from './env'
import { groupPeople, isDue, openWith } from './logic'
import { Failed, Loading, placeText, SideThumbs, SoulArt } from './parts'
import { PremiumGate } from './PremiumGate'
import { publishList } from './publish'
import { byRare, findSouls } from './souls'
import { tradeStrings as s } from './strings'
import type { PeoplePage, Soul, TradePerson } from './types'
import { usePeople, type People as Loaded } from './use-people'

// Con quién cambiar: quien encaja con el personaje activo o, al buscar un alma, quien la ofrece.

/** De cuántas almas de una búsqueda se enseña quién las ofrece: cada una es una petición. */
const SOULS_SHOWN = 4
/** Cuántas de las que nadie ofrece se nombran. */
const NAMED = 4

function PersonRow({ env, one, soul }: { env: TradeEnv; one: TradePerson; soul: number }) {
  const { mine, character, view, go, souls } = env
  const { person, seen, gets, gives, offers } = one
  const trades = mine && mine !== 'error' ? mine.trades : []
  const trade = openWith(trades, character.id, person.id)
  const current = view.person === person.id || (trade !== undefined && view.trade === trade.id)
  const tag =
    trade &&
    (trade.state === 'accepted'
      ? s.people.tags.accepted
      : isDue(trade)
        ? s.people.tags.due
        : s.people.tags.waiting)
  return (
    <li
      className="tb-ad"
      data-open={current ? '' : undefined}
      data-person={person.id}
      data-trade={trade?.id}
    >
      <div className="tb-ad__in">
        <Face person={person} size="md" />
        <div className="tb-ad__x">
          <p className="tb-ad__h">
            <button
              type="button"
              className="tb-ad__t"
              aria-current={current || undefined}
              onClick={() =>
                go(
                  trade
                    ? { trade: trade.id, counter: false, person: '' }
                    : { person: person.id, soul, trade: '', counter: false },
                )
              }
            >
              {person.name}
            </button>
            {tag && (
              <span className={trade && isDue(trade) ? 'tb-tag tb-tag--new' : 'tb-tag'}>{tag}</span>
            )}
          </p>
          <p className="tb-ad__s">{dots([person.breed, seen && s.seen[seen]])}</p>
          <p className="it-sides">
            {soul ? (
              <span className="it-side__l">
                {[s.people.offers(offers ?? 1), gives.length > 0 && s.people.lacks(gives.length)]
                  .filter(Boolean)
                  .join('. ')}
              </span>
            ) : (
              <>
                <SideThumbs
                  label={gets.length === 1 ? s.people.youLack.one : s.people.youLack.many}
                  side={gets}
                  souls={souls}
                />
                <SideThumbs
                  label={gives.length === 1 ? s.people.theyLack.one : s.people.theyLack.many}
                  side={gives.map((monsterId) => ({ monsterId, quantity: 1 }))}
                  souls={souls}
                />
              </>
            )}
          </p>
        </div>
      </div>
    </li>
  )
}

const Rows = ({ env, people, soul }: { env: TradeEnv; people: TradePerson[]; soul: number }) => (
  <ul className="tb-list" role="list">
    {people.map((one) => (
      <PersonRow key={one.person.id} env={env} one={one} soul={soul} />
    ))}
  </ul>
)

/** Una lista de gente con su carga, su fallo y su «Ver más». */
function Listed({
  loaded,
  children,
}: {
  loaded: Loaded
  children: (page: PeoplePage) => ReactNode
}) {
  const { page, more, showMore, retry } = loaded
  if (page === null) return <Loading>{s.loading}</Loading>
  if (page === 'error') return <Failed onRetry={retry} />
  return (
    <>
      {children(page)}
      {page.next && (
        <div className="tb-more-posts">
          {more === 'error' && (
            <p className="tb-err" role="alert">
              {s.failed}
            </p>
          )}
          <button
            type="button"
            className="tb-btn"
            aria-disabled={more === 'loading'}
            onClick={() => more !== 'loading' && showMore()}
          >
            {more === 'loading' ? s.loadingMore : s.more}
          </button>
        </div>
      )}
    </>
  )
}

const Nobody = ({ lead, children }: { lead: string; children: ReactNode }) => (
  <div className="tb-empty">
    <p>
      <b>{lead}</b> {children}
    </p>
  </div>
)

/** Todos, por lo que se puede cambiar con cada uno. */
function Everyone({ env, server }: { env: TradeEnv; server: string }) {
  const { premium, character, version, summary } = env
  const loaded = usePeople(character.id, 0, version)
  return (
    <Listed loaded={loaded}>
      {({ people }) => (
        <>
          {people.length === 0 ? (
            <Nobody lead={s.people.nobody(server)}>
              {!premium
                ? s.people.nobodyFree
                : summary?.kept
                  ? s.people.nobodyListed
                  : s.people.nobodyUnlisted}
            </Nobody>
          ) : (
            groupPeople(people).map(([group, list]) => (
              <section key={group} className="it-group" aria-label={s.people.groups[group]}>
                <h3 className="it-gh">{s.people.groups[group]}</h3>
                <Rows env={env} people={list} soul={0} />
              </section>
            ))
          )}
          {!premium && people.length > 0 && (
            <div className="it-pad">
              <PremiumGate {...s.people.gate} />
            </div>
          )}
        </>
      )}
    </Listed>
  )
}

/** Un alma y quién la ofrece. */
function SoulPeople({
  env,
  soul,
  server,
  offered,
}: {
  env: TradeEnv
  soul: Soul
  server: string
  /** Se sabe que nadie la ofrece: no hace falta pedir nada. */
  offered: boolean
}) {
  const owned = soulCount(env.progress, soul.id) > 0
  return (
    <section className="it-res" aria-label={soul.name}>
      <div className="it-soulh">
        <SoulArt soul={soul} />
        <p>
          <b>{soul.name}</b>
          <span>{dots([placeText(soul), owned ? s.people.have : s.people.miss])}</span>
        </p>
      </div>
      {offered ? (
        <Offering env={env} soul={soul} server={server} />
      ) : (
        <p className="tb-none">{s.people.nobodyFor(server)}</p>
      )}
    </section>
  )
}

function Offering({ env, soul, server }: { env: TradeEnv; soul: Soul; server: string }) {
  const loaded = usePeople(env.character.id, soul.id, env.version)
  return (
    <Listed loaded={loaded}>
      {({ people }) =>
        people.length === 0 ? (
          <p className="tb-none">{s.people.nobodyFor(server)}</p>
        ) : (
          <Rows env={env} people={people} soul={soul.id} />
        )
      }
    </Listed>
  )
}

/** Lo que se encontró al escribir: las que alguien ofrece, con su gente, y las demás por su nombre. */
function Results({ env, text, server }: { env: TradeEnv; text: string; server: string }) {
  const counts = env.summary?.offers
  const offers = ({ id }: Soul) => (counts ? (counts[id] ?? 0) : 1)
  const found = findSouls(env.souls.list, text).sort(
    (a, b) => offers(b) - offers(a) || byRare(a, b),
  )
  if (found.length === 0) {
    return (
      <Nobody lead={s.people.noName[0]}>
        <span>{s.people.noName[1]}</span>
      </Nobody>
    )
  }
  const offered = found.filter((soul) => offers(soul) > 0)
  const none = found.filter((soul) => offers(soul) === 0)
  if (offered.length === 0) {
    return none
      .slice(0, SOULS_SHOWN)
      .map((soul) => (
        <SoulPeople key={soul.id} env={env} soul={soul} server={server} offered={false} />
      ))
  }
  const names = none
    .slice(0, NAMED)
    .map(({ name }) => name)
    .join(', ')
  return (
    <>
      {offered.slice(0, SOULS_SHOWN).map((soul) => (
        <SoulPeople key={soul.id} env={env} soul={soul} server={server} offered />
      ))}
      {offered.length > SOULS_SHOWN && <p className="tb-none">{s.people.others}</p>}
      {names && (
        <p className="tb-none">
          {s.people.nobodyOffers} {none.length > NAMED ? s.people.andMore(names) : `${names}.`}
        </p>
      )}
    </>
  )
}

/** El buscador, que va con las pestañas y no se desliza con la lista. */
export function PeopleSearch({
  env,
  text,
  onSearch,
}: {
  env: TradeEnv
  text: string
  onSearch: (text: string) => void
}) {
  const id = useId()
  const { view, souls, go } = env
  // Al llegar a un alma desde su tarjeta, el buscador dice cuál es; al escribir sigue siendo el mismo.
  const [filled, setFilled] = useState({ soul: view.soul, times: 0 })
  if (filled.soul !== view.soul) {
    setFilled({ soul: view.soul, times: filled.times + (view.soul ? 1 : 0) })
  }
  return (
    <div className="it-find" role="search">
      <label className="sr-only" htmlFor={id}>
        {s.people.find}
      </label>
      <SearchBox
        key={filled.times}
        id={id}
        icon={SEARCH}
        placeholder={s.people.placeholder}
        initial={view.soul ? souls.get(view.soul).name : text}
        onSearch={(next) => {
          onSearch(next)
          if (view.soul) go({ soul: 0 })
        }}
      />
    </div>
  )
}

/** «Gente». `text`, lo que se busca; `onClear` lo quita. */
export function People({
  env,
  text,
  onClear,
}: {
  env: TradeEnv
  text: string
  onClear: () => void
}) {
  const { premium, summary, view, souls, character } = env
  const [busy, setBusy] = useState(false)
  const server = character.server ?? ''
  const spare = souls.list.some(({ id }) => soulCount(env.progress, id) > 1)
  return (
    <>
      {premium && summary && summary.kept === null && spare && (
        <div className="it-tip">
          <p>
            <b>{s.people.tip.title}</b> {s.people.tip.text}
          </p>
          <button
            type="button"
            className="tb-btn"
            data-tone="primary"
            aria-disabled={busy}
            onClick={async () => {
              if (busy) return
              setBusy(true)
              await publishList(env, true)
              setBusy(false)
            }}
          >
            {s.people.tip.button}
          </button>
        </div>
      )}
      {view.soul ? (
        <SoulPeople
          key={view.soul}
          env={env}
          soul={souls.get(view.soul)}
          server={server}
          offered={!summary || (summary.offers[view.soul] ?? 0) > 0}
        />
      ) : text ? (
        <Results env={env} text={text} server={server} />
      ) : (
        <Everyone env={env} server={server} />
      )}
      {(view.soul > 0 || text !== '') && (
        <div className="it-pad">
          <button type="button" className="tb-btn" onClick={onClear}>
            {view.soul ? s.people.all : s.people.clear}
          </button>
        </div>
      )}
    </>
  )
}
