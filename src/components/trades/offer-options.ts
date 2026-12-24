// De qué se puede elegir en cada lado de una oferta (tests/unit/trades-form.test.ts).
import { call } from '@/components/game/comments/call'
import { soulCount } from '@/lib/checklists/progress/souls'

import type { TradeEnv } from './env'
import { amountsOf, type Amounts } from './logic'
import { sendProgress } from './progress'
import { byRare } from './souls'
import type { OwnList, PersonDetail, Side, TradeDetail, Trader } from './types'
import { readList } from './use-list'

/** Hasta cuántas de cada alma, y cuáles sirven a quien las recibe. */
export type Options = { max: Amounts; good: ReadonlySet<number> }
export type Offerable = {
  person: Trader
  seen: PersonDetail['seen']
  /** El cambio que se contesta; `null` en una oferta nueva. */
  trade: TradeDetail | null
  /** Con qué personaje se hace. */
  me: string
  sides: Record<Side, Options>
}

/** Sin Premium no hay contador: de una que se tiene, se dice cuántas se dan. */
export const FREE_MAX = 9

const union = (one: Amounts, other: Amounts): Amounts => ({ ...one, ...other })

/** Lo que se elige de cada lado, con lo que contestó el servidor. */
export function optionsOf({
  env,
  detail,
  own,
  trade,
}: {
  env: Pick<TradeEnv, 'premium' | 'souls' | 'progress'>
  /** `null` si la otra persona no tiene lista: solo se sabe lo que dijo en su oferta. */
  detail: PersonDetail | null
  own: OwnList | null
  trade: TradeDetail | null
}): Record<Side, Options> {
  const { premium, souls, progress } = env
  const round = { gets: amountsOf(trade?.gets ?? []), gives: amountsOf(trade?.gives ?? []) }
  const ids = Object.keys(round.gets).map(Number)
  const marked = souls.list.filter(({ id }) => soulCount(progress, id) > 0)
  return {
    gets: detail
      ? { max: amountsOf(detail.offers), good: new Set(detail.gets.map((one) => one.monsterId)) }
      : { max: round.gets, good: new Set(ids.filter((id) => soulCount(progress, id) === 0)) },
    gives: premium
      ? {
          max: Object.fromEntries(
            (own?.souls ?? [])
              .filter(({ offered }) => offered > 0)
              .map(({ monsterId, offered }) => [monsterId, offered]),
          ),
          good: new Set(detail?.gives),
        }
      : {
          max: union(
            Object.fromEntries(marked.map(({ id }) => [id, FREE_MAX])),
            // Lo que ya pedía la otra persona, aunque aquí no conste.
            Object.fromEntries(
              Object.entries(round.gives).map(([id, n]) => [id, Math.max(n, FREE_MAX)]),
            ),
          ),
          good: new Set(marked.map(({ id }) => id)),
        },
  }
}

/** Las que sirven, la más rara primero: de ellas sale la oferta que se propone. */
export const rareFirst = (ids: Iterable<number>, { get }: TradeEnv['souls']): number[] =>
  [...ids].sort((a, b) => byRare(get(a), get(b)))

/** Pide lo que hace falta para armar la oferta que dice `env.view`. */
export async function loadOffer(env: TradeEnv): Promise<Offerable | 'error' | 'gone'> {
  const { view, character, premium } = env
  // Lo que se acaba de contar en la lista del Ocre también se puede dar.
  await sendProgress()
  let trade: TradeDetail | null = null
  if (view.counter) {
    const { status, data } = await call<{ trade: TradeDetail }>(`/api/intercambios/${view.trade}`)
    if (status !== 200 || !data) return status === 404 ? 'gone' : 'error'
    trade = data.trade
  }
  const me = trade?.me.id ?? character.id
  const person = trade?.person.id ?? view.person
  const [detail, own] = await Promise.all([
    call<PersonDetail>(`/api/intercambios/gente/${person}?${new URLSearchParams({ profile: me })}`),
    premium ? readList(me) : null,
  ])
  const listed = detail.status === 200 && detail.data
  if (!listed && detail.status !== 404) return 'error'
  // A quien hizo la oferta se le contesta aunque no publique su lista.
  if (!listed && !trade) return 'gone'
  if (own && (own.status !== 200 || !own.data)) return 'error'
  const known = listed || null
  return {
    person: trade?.person ?? known!.person,
    seen: known?.seen ?? null,
    trade,
    me,
    sides: optionsOf({ env, detail: known, own: own?.data ?? null, trade }),
  }
}
