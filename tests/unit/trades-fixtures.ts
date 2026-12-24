import { soulsOf } from '@/components/trades/souls'
import { LIST } from '@/components/trades/trades-url'
import type { TradeEnv } from '@/components/trades/env'
import type {
  Soul,
  TradeCard,
  TradeDetail,
  TradeEvent,
  TradePerson,
  Trader,
} from '@/components/trades/types'
import type { Character } from '@/lib/checklists/progress/character'
import { emptyProgress, type Progress } from '@/lib/checklists/progress/store'

// Lo que contesta /api/intercambios, para las pruebas de sus islas.

/** De la más rara a la más común. */
export const CATALOG: Omit<Soul, 'search'>[] = [
  { id: 1, name: 'Cráneo Real', place: 'Cráneo de Cristal', level: 120, stage: 3, image: null },
  { id: 2, name: 'Kwakno el Ágil', place: 'Costa', level: 60, stage: 2, image: null },
  { id: 3, name: 'Milubo el Astuto', place: 'Campos', level: 20, stage: 1, image: null },
  { id: 4, name: 'Tofubino', place: 'Campos', level: 10, stage: 1, image: null },
]
export const SOULS = soulsOf(CATALOG)

export const KIWI: Trader = { id: 'kiwi', name: 'Kiwi', breed: 'Pandawa', head: null }
export const ME: Trader = { id: 'lin', name: 'Lin', breed: 'Sram', head: null }
export const LIN: Character = {
  id: 'lin',
  name: 'Lin',
  server: 'Tal Kasha',
  head: '/img/game/cabezas/sram-mujer.webp',
  readOnly: false,
}

/** `{ 3: 2 }`: dos de la 3. */
export function owned(counts: Record<number, number>): Progress {
  const many = Object.entries(counts).filter(([, n]) => n > 1)
  return {
    ...emptyProgress(),
    souls: Object.fromEntries(Object.keys(counts).map((id) => [id, 1])),
    ...(many.length > 0 && { soulCounts: Object.fromEntries(many) }),
  }
}

export const tradePerson = (over: Partial<TradePerson> = {}): TradePerson => ({
  person: KIWI,
  seen: 'today',
  gets: [{ monsterId: 1, quantity: 1 }],
  gives: [3],
  ...over,
})

export const tradeEvent = (over: Partial<TradeEvent> = {}): TradeEvent => ({
  id: 'e1',
  kind: 'offer',
  round: 1,
  by: 'them',
  body: null,
  at: '2026-12-23T10:00:00.000Z',
  reported: false,
  ...over,
})

/** Kiwi da la 1 por la 3, y le toca contestar a quien mira. */
export const tradeCard = (over: Partial<TradeCard> = {}): TradeCard => ({
  id: 't1',
  server: 'Tal Kasha',
  person: KIWI,
  me: ME,
  state: 'open',
  turn: 'me',
  confirmed: { me: false, them: false },
  round: 1,
  gets: [{ monsterId: 1, quantity: 1 }],
  gives: [{ monsterId: 3, quantity: 1 }],
  expiresAt: new Date(Date.now() + 71 * 60 * 60_000).toISOString(),
  changedAt: '2026-12-23T10:00:00.000Z',
  unread: false,
  ...over,
})
export const tradeDetail = (over: Partial<TradeDetail> = {}): TradeDetail => {
  const card = tradeCard(over)
  return {
    ...card,
    missing: { gives: [], gets: [] },
    changes: [],
    canUndo: false,
    seenAt: '2026-12-23T11:00:00.000Z',
    reported: false,
    rounds: [{ round: card.round, gets: card.gets, gives: card.gives }],
    events: [tradeEvent()],
    before: null,
    ...over,
  }
}

export const tradeEnv = (over: Partial<TradeEnv> = {}): TradeEnv => ({
  premium: true,
  character: LIN,
  souls: SOULS,
  progress: emptyProgress(),
  summary: null,
  mine: null,
  view: LIST,
  version: 0,
  changed: () => {},
  go: () => {},
  first: undefined,
  say: () => {},
  ...over,
})
