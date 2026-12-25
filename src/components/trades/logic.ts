// La lógica de los intercambios en el navegador, sin React ni red (tests/unit/trades-logic.test.ts).
import { MAX_SOULS_PER_SIDE } from '@/lib/trades/limits'
import { dots } from '@/lib/text/dots'

import type { Souls } from './souls'
import { tradeStrings as s } from './strings'
import type { TradeCard, TradePerson, TradeSoul, TradeState } from './types'

const HOUR = 60 * 60_000
const DAY = 24 * HOUR

/** Lo que queda, en corto («3 días», «5 h»), y si se dice en singular («Queda 1 día»). */
export function leftOf(until: string, now: number): { text: string; one: boolean } {
  const left = Date.parse(until) - now
  if (left < HOUR) return { text: s.left.soon, one: true }
  const inDays = left >= DAY
  const n = inDays ? Math.round(left / DAY) : Math.floor(left / HOUR)
  return { text: inDays ? s.left.days(n) : s.left.hours(n), one: n === 1 }
}
export const leftText = (until: string, now: number): string => leftOf(until, now).text

export const isLive = ({ state }: { state: TradeState }) => state === 'open' || state === 'accepted'
export const isDue = ({ state, turn }: Pick<TradeCard, 'state' | 'turn'>) =>
  state === 'open' && turn === 'me'
/** Donde aún se escribe; lo demás cerrado solo se lee. */
export const isTalking = (trade: { state: TradeState }) =>
  isLive(trade) || trade.state === 'disputed'

/** Lo que dice una fila de «Mis cambios» bajo el nombre. */
export function stateText(trade: TradeCard, now: number): string {
  const { state, turn, confirmed, person } = trade
  const { text: left, one } = leftOf(trade.expiresAt, now)
  if (state === 'open') return turn === 'me' ? s.mine.youHave(left) : s.mine.theyHave(left)
  if (state !== 'accepted') return s.mine.states[state]
  const said = confirmed.me
    ? s.mine.confirmedMe(person.name)
    : confirmed.them && s.mine.confirmedThem(person.name)
  return dots([said, one ? s.mine.lastDay(left) : s.mine.left(left)])
}

export type TradeGroup = 'due' | 'accepted' | 'waiting' | 'closed'
const groupOf = (trade: TradeCard): TradeGroup =>
  isDue(trade)
    ? 'due'
    : trade.state === 'accepted'
      ? 'accepted'
      : trade.state === 'open'
        ? 'waiting'
        : 'closed'

/** «Mis cambios» por lo que toca hacer; los grupos sin ninguno no salen. */
export const groupTrades = (trades: TradeCard[]): [TradeGroup, TradeCard[]][] =>
  (['due', 'accepted', 'waiting', 'closed'] as const)
    .map((group): [TradeGroup, TradeCard[]] => [
      group,
      trades.filter((one) => groupOf(one) === group),
    ])
    .filter(([, list]) => list.length > 0)

export type PeopleGroup = 'both' | 'gets' | 'gives'
/** La gente por lo que se puede cambiar con ella. */
export const groupPeople = (people: TradePerson[]): [PeopleGroup, TradePerson[]][] =>
  (['both', 'gets', 'gives'] as const)
    .map((group): [PeopleGroup, TradePerson[]] => [
      group,
      people.filter(({ gets, gives }) => {
        const kind = gets.length === 0 ? 'gives' : gives.length === 0 ? 'gets' : 'both'
        return kind === group
      }),
    ])
    .filter(([, list]) => list.length > 0)

/** El cambio que ya hay abierto con alguien, con el personaje de ahora: no caben dos. */
export const openWith = (trades: TradeCard[], me: string, person: string): TradeCard | undefined =>
  trades.find((trade) => isLive(trade) && trade.me.id === me && trade.person.id === person)

/** Un lado mientras se arma: cuántas de cada alma. */
export type Amounts = Record<number, number>
export const amountsOf = (side: readonly TradeSoul[]): Amounts =>
  Object.fromEntries(side.map(({ monsterId, quantity }) => [monsterId, quantity]))
export const sideOf = (amounts: Amounts): TradeSoul[] =>
  Object.entries(amounts).map(([id, quantity]) => ({ monsterId: Number(id), quantity }))
export const totalOf = (amounts: Amounts): number =>
  Object.values(amounts).reduce((sum, n) => sum + n, 0)

export function sameAmounts(one: Amounts, other: Amounts): boolean {
  const ids = Object.keys(one)
  return (
    ids.length === Object.keys(other).length &&
    ids.every((id) => one[Number(id)] === other[Number(id)])
  )
}

/** Lo elegido que aún se puede dar: hasta `max` de cada una, y las que ya no están, fuera. */
export const within = (amounts: Amounts, max: Amounts): Amounts =>
  Object.fromEntries(
    Object.entries(amounts).flatMap(([id, n]) => {
      const most = Math.min(n, max[Number(id)] ?? 0)
      return Number.isInteger(n) && most > 0 ? [[id, most]] : []
    }),
  )

/** Pone `n` de un alma, o la quita con 0; `null` si ya no caben más distintas en ese lado. */
export function withAmount(amounts: Amounts, id: number, n: number): Amounts | null {
  const { [id]: had, ...rest } = amounts
  if (n < 1) return rest
  if (!had && Object.keys(rest).length >= MAX_SOULS_PER_SIDE) return null
  return { ...amounts, [id]: n }
}

const EVEN = 2
const one = (ids: number[]): Amounts => Object.fromEntries(ids.map((id) => [id, 1]))
/**
 * Un cambio parejo con lo que encaja, hasta dos de cada lado, para tocar poco. `gets` y `gives`, lo que
 * sirve a cada uno, lo más raro primero; `soul`, la que se buscaba, entra siempre.
 */
export function suggested(
  gets: number[],
  gives: number[],
  soul = 0,
): { gets: Amounts; gives: Amounts } {
  const wanted = soul ? [soul, ...gets.filter((id) => id !== soul)] : gets
  const n = Math.min(wanted.length, gives.length, EVEN)
  return { gets: one(wanted.slice(0, n || 1)), gives: one(gives.slice(0, n)) }
}

/** «Milubo ×2, Kwakno»: las almas de un lado, por su nombre. */
export const namesOf = (side: readonly TradeSoul[], souls: Souls): string =>
  side
    .map(({ monsterId, quantity }) => {
      const { name } = souls.get(monsterId)
      return quantity > 1 ? `${name} ×${quantity}` : name
    })
    .join(', ')

/** Lo que hay de más y de menos entre dos versiones de un lado. */
export function difference(
  from: readonly TradeSoul[],
  to: readonly TradeSoul[],
): { more: TradeSoul[]; less: TradeSoul[] } {
  const [before, after] = [amountsOf(from), amountsOf(to)]
  const over = (one: Amounts, other: Amounts) =>
    sideOf(one).flatMap(({ monsterId, quantity }) => {
      const extra = quantity - (other[monsterId] ?? 0)
      return extra > 0 ? [{ monsterId, quantity: extra }] : []
    })
  return { more: over(after, before), less: over(before, after) }
}

/** Del código del servidor a lo que se dice; con un fallo sin código, `failed`. */
export function errorText(status: number, code?: string, failed: string = s.errors.failed): string {
  if (status === 401) return s.errors.signedOut
  const known: Partial<Record<string, string>> = s.errors
  return (code && code !== 'failed' && known[code]) || (status === 429 ? s.errors.limit : failed)
}
