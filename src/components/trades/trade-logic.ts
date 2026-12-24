// Lo que se dice de un intercambio abierto y su conversación, sin React ni red
// (tests/unit/trades-logic.test.ts).
import { difference, namesOf } from './logic'
import type { Souls } from './souls'
import { tradeDetailStrings as s } from './trade-strings'
import type { Sides, TradeDetail, TradeEvent } from './types'

/** Qué cambió entre dos ofertas, desde el lado de quien mira: «recibes también Milubo; ya no das Kwakno». */
export function changesText(from: Sides, to: Sides, souls: Souls): string {
  const [gets, gives] = [difference(from.gets, to.gets), difference(from.gives, to.gives)]
  return [
    gets.more.length > 0 && s.changes.getsMore(namesOf(gets.more, souls)),
    gets.less.length > 0 && s.changes.getsLess(namesOf(gets.less, souls)),
    gives.more.length > 0 && s.changes.givesMore(namesOf(gives.more, souls)),
    gives.less.length > 0 && s.changes.givesLess(namesOf(gives.less, souls)),
  ]
    .filter(Boolean)
    .join('; ')
}

/** La oferta de antes de la que hay, mientras se decide; `null` en la primera. */
export const previousOf = ({ state, round, rounds }: TradeDetail) =>
  (state === 'open' && rounds.find((one) => one.round === round - 1)) || null

/** Lo que pasó, en una línea; un mensaje no la tiene, y de un paso que no se conoce no se dice nada. */
export function eventText(event: TradeEvent, trade: TradeDetail, souls: Souls): string | null {
  const texts: Partial<Record<string, readonly [string, (name: string) => string]>> = s.events
  const text = texts[event.kind]
  if (!text) return null
  const said = event.by === 'me' ? text[0] : text[1](trade.person.name)
  if (event.kind !== 'counter') return said
  const [was, now] = [event.round - 1, event.round].map((round) =>
    trade.rounds.find((one) => one.round === round),
  )
  return was && now ? `${said}: ${changesText(was, now, souls)}` : said
}

/**
 * Lo último que mandó el servidor, sin perder lo anterior que ya se había cargado. Si entre lo de antes y
 * lo nuevo falta algo, vale solo lo nuevo.
 */
export function mergeTrade(old: TradeDetail | null, fresh: TradeDetail): TradeDetail {
  const at = old?.events.findIndex(({ id }) => id === fresh.events[0]?.id) ?? -1
  if (!old || at <= 0) return fresh
  return withOlder(fresh, { ...old, events: old.events.slice(0, at) })
}

/** Pone delante lo anterior, con las ofertas de las que habla. */
export function withOlder(trade: TradeDetail, older: TradeDetail): TradeDetail {
  const known = new Set(trade.rounds.map(({ round }) => round))
  return {
    ...trade,
    events: [...older.events, ...trade.events],
    rounds: [...older.rounds.filter(({ round }) => !known.has(round)), ...trade.rounds],
    before: older.before,
  }
}

/** El primer paso de la otra persona después de `seenAt`: antes va la línea de «Nuevo». */
export function firstNew(events: TradeEvent[], seenAt: string | null): string | undefined {
  // Sin haberla leído nunca, todo es nuevo: no hay nada que separar.
  if (!seenAt) return undefined
  const at = events.findIndex(({ by, at }) => by === 'them' && Date.parse(at) > Date.parse(seenAt))
  return at > 0 ? events[at]!.id : undefined
}

type Box = { title: string; text: string; tone?: 'me' | 'done' }
/** Lo que se dice de un intercambio cerrado. */
export function closedText({ state, person, confirmed }: TradeDetail): Box | null {
  if (state === 'open' || state === 'accepted') return null
  const texts = s.state
  const pair =
    state === 'unconfirmed' || state === 'disputed'
      ? confirmed.me
        ? texts[state].me(person.name)
        : texts[state].them
      : texts[state]
  return { title: pair[0], text: pair[1], ...(state === 'done' && { tone: 'done' as const }) }
}
