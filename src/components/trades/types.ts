// La forma de lo que devuelve /api/intercambios. Es la de src/lib/trades (store.ts, mine.ts), repetida a
// propósito, como en el tablero: a estas islas se llega desde la cabecera de las páginas ISR, y
// tests/unit/member-viewer-isr.test.ts cuenta también los imports de tipos.
// tests/unit/trades-logic.test.ts comprueba que siguen siendo iguales.

/** Alguien con quien cambiar, o el personaje propio: nunca su cuenta. */
export type Trader = { id: string; name: string; breed: string | null; head: string | null }

export type TradeSoul = { monsterId: number; quantity: number }
export type Sides = { gives: TradeSoul[]; gets: TradeSoul[] }
export type Side = keyof Sides

export type TradePerson = {
  person: Trader
  seen: 'today' | 'week' | null
  /** Lo que ofrece y le falta a quien mira. */
  gets: TradeSoul[]
  /** Lo que le sobra a quien mira y le falta a esa persona. Solo con Premium. */
  gives: number[]
  /** Cuántas ofrece del alma que se buscó. */
  offers?: number
}
export type PeoplePage = { people: TradePerson[]; next: string | null; fits?: number }
/** Una persona con todo lo que ofrece. */
export type PersonDetail = Omit<TradePerson, 'offers'> & { offers: TradeSoul[] }

export type TradeState =
  | 'open'
  | 'accepted'
  | 'done'
  | 'rejected'
  | 'withdrawn'
  | 'cancelled'
  | 'expired'
  | 'unconfirmed'
  | 'disputed'

export type TradeCard = Sides & {
  id: string
  server: string
  person: Trader
  /** Con cuál de sus personajes. */
  me: Trader
  state: TradeState
  turn: 'me' | 'them' | null
  confirmed: { me: boolean; them: boolean }
  round: number
  expiresAt: string
  changedAt: string
  unread: boolean
}

export type TradeEvent = {
  id: string
  kind: string
  round: number
  by: 'me' | 'them'
  body: string | null
  at: string
  reported: boolean
}

export type SoulChange = { monsterId: number; before: number; after: number }

export type TradeDetail = TradeCard & {
  missing: { gives: number[]; gets: number[] }
  changes: SoulChange[]
  canUndo: boolean
  /** Hasta cuándo se había leído. */
  seenAt: string | null
  reported: boolean
  rounds: (Sides & { round: number })[]
  events: TradeEvent[]
  before: string | null
}

export type MyTrades = { trades: TradeCard[]; more: boolean }

export type TradeSummary = {
  server: string | null
  /** Las ofertas que esperan respuesta. */
  waiting: { count: number; faces: (string | null)[] }
  /** Cuántas personas ofrecen cada alma. */
  offers: Record<string, number>
  /** Con cuántas personas se encaja. */
  fits: number
  faces: (string | null)[]
  /** Cuántas de cada repetida no se ofrecen; `null` si la lista no está publicada. */
  kept: Record<string, number> | null
}

export type OwnSoul = {
  monsterId: number
  count: number
  held: number
  promised: number
  offered: number
}
export type OwnList = {
  profileId: string
  server: string | null
  listed: boolean
  souls: OwnSoul[]
}

/** Lo que contesta una escritura: si no se pudo releer, solo el `id`; si no salió, por qué. */
export type WriteAnswer = {
  id?: string
  trade?: TradeDetail
  missing?: { gives: number[]; gets: number[] }
  /** Lo que cambió en la lista del personaje del cambio. */
  progress?: { profile: string; entries: unknown[] }
}

/** Un alma de la lista del Ocre. */
export type Soul = {
  id: number
  name: string
  place: string
  level: number | null
  stage: number
  image: string | null
  /** Nombre y zona, sin acentos y en minúsculas. */
  search: string
}

/** Lo que se le pide al servidor. */
export type Action = 'accept' | 'reject' | 'withdraw' | 'cancel' | 'confirm' | 'undo' | 'not_done'
/** Lo que se pregunta antes: deshacer no, que ya es la vuelta atrás. */
export type Asked = Exclude<Action, 'undo'>
