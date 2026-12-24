// Las reglas del intercambio de almas (C2), aprobadas por el dueño el 2026-12-23. Sin base ni red.
// Publicar las repetidas y ver con quién se encaja en los dos sentidos es de Premium; ofrecer,
// contestar y cerrar un cambio, de cualquier cuenta. Eso lo decide el servidor en cada petición.
import { SOUL_COUNT_MAX } from '@/lib/checklists/progress/store'
import { parsePlainText, REPORT_LIMIT, REPORT_REASONS } from '@/lib/comments/rules'
import { MESSAGE_LIMIT } from '@/lib/conversations/rules'

import { MAX_SOULS_PER_SIDE, OFFER_NOTE_MAX_CHARS } from './limits'

export * from './limits'

const HOUR = 60 * 60_000
const DAY = 24 * HOUR

/** «3 días para contestar cada oferta»: una contraoferta los vuelve a contar. */
export const TURN_TTL_MS = 3 * DAY
/** «7 para confirmar un cambio aceptado». */
export const CONFIRM_TTL_MS = 7 * DAY
/** Cerrado, su conversación se lee 7 días más y luego se borra. */
export const CLOSED_TRADE_MS = 7 * DAY
/** Una lista deja de verse si su dueño no entra en 14 días, y vuelve cuando entra. */
export const LIST_HIDDEN_AFTER_MS = 14 * DAY
/** «10 ofertas abiertas por cuenta». */
export const MAX_OPEN_TRADES = 10

/** Los límites de peticiones de un miembro (`takeLimit`). */
export const TRADE_LIMITS = {
  /** Ofertas nuevas. */
  offer: { max: 20, windowMs: DAY },
  /** Contraofertas, cambios de estado, la lista y marcar como leído. */
  edit: { max: 60, windowMs: 60_000 },
  /** Buscar gente y el resumen: las lecturas más caras. Nadie abre tantas páginas en un minuto. */
  search: { max: 60, windowMs: 60_000 },
  /** Las demás lecturas, juntas: con el canal en vivo una página abierta lee varias veces seguidas. */
  read: { max: 240, windowMs: 60_000 },
  message: MESSAGE_LIMIT,
  report: REPORT_LIMIT,
} as const

export const tradeOffersKey = (memberId: string) => `trade-offers:${memberId}`
export const tradeEditsKey = (memberId: string) => `trade-edits:${memberId}`
export const tradeSearchesKey = (memberId: string) => `trade-searches:${memberId}`
export const tradeReadsKey = (memberId: string) => `trade-reads:${memberId}`
export const tradeMessagesKey = (memberId: string) => `trade-messages:${memberId}`
export const tradeReportsKey = (memberId: string) => `trade-reports:${memberId}`

/** Las claves de `member_rate_limit` de los intercambios de un miembro (se borran con él). */
export const tradeRateKeys = (memberId: string) => [
  tradeOffersKey(memberId),
  tradeEditsKey(memberId),
  tradeSearchesKey(memberId),
  tradeReadsKey(memberId),
  tradeMessagesKey(memberId),
  tradeReportsKey(memberId),
]

/**
 * Cuántas ofrece de un alma: la misión pide una, así que esa no sobra nunca. Tampoco las que se
 * guarda (`held`) ni las prometidas en un cambio aceptado que aún no ha confirmado.
 */
export const offeredCount = (soul: { count: number; held: number; promised: number }): number =>
  Math.max(0, soul.count - 1 - soul.held - soul.promised)

export type TradeSoul = { monsterId: number; quantity: number }

/** `{ monsterId, quantity }` de una petición, desde `min`, o `null` si no vale. */
function parseSoul(value: unknown, min: number): TradeSoul | null {
  if (typeof value !== 'object' || value === null) return null
  const { monsterId, quantity } = value as Record<string, unknown>
  if (typeof monsterId !== 'number' || !Number.isInteger(monsterId)) return null
  // Siempre se queda con una: el tope del contador no lo puede dar, ni guardarse, nadie.
  const valid = Number.isInteger(quantity) && (quantity as number) < SOUL_COUNT_MAX
  return valid && (quantity as number) >= min ? { monsterId, quantity: quantity as number } : null
}

/** Cuántas se guarda de un alma: `{ monsterId, quantity }`, desde 0. */
export const parseHold = (value: unknown): TradeSoul | null => parseSoul(value, 0)

/**
 * Un lado de una oferta (`[{ monsterId, quantity }]`), o `null` si no vale: de 1 a 12 almas distintas,
 * todas de `souls`, las que se pueden cambiar. Sale ordenado, para comparar dos rondas.
 */
export function parseSide(value: unknown, souls: ReadonlySet<number>): TradeSoul[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_SOULS_PER_SIDE) return null
  const side = new Map<number, number>()
  for (const entry of value as unknown[]) {
    const soul = parseSoul(entry, 1)
    if (!soul || !souls.has(soul.monsterId) || side.has(soul.monsterId)) return null
    side.set(soul.monsterId, soul.quantity)
  }
  return [...side]
    .map(([monsterId, quantity]) => ({ monsterId, quantity }))
    .sort((a, b) => a.monsterId - b.monsterId)
}

/**
 * El mensaje de una oferta: `null` sin nada escrito, porque es opcional, y `undefined` si no vale.
 */
export function parseNote(value: unknown): string | null | undefined {
  if (value === undefined || value === null) return null
  if (typeof value !== 'string') return undefined
  const blank = parsePlainText(value, Infinity) === null
  return blank ? null : (parsePlainText(value, OFFER_NOTE_MAX_CHARS) ?? undefined)
}

/**
 * El estado de un intercambio. `open`: alguien tiene que contestar la última oferta. `accepted`:
 * toca hacerlo en el juego y confirmar. Los demás están cerrados: `expired`, nadie contestó a
 * tiempo; `unconfirmed`, faltó confirmar; `disputed`, uno confirmó y el otro dice que no se hizo.
 */
export type TradeStatus =
  | 'open'
  | 'accepted'
  | 'done'
  | 'rejected'
  | 'withdrawn'
  | 'cancelled'
  | 'expired'
  | 'unconfirmed'
  | 'disputed'

/** Quién es quién en un intercambio: `from` hizo la primera oferta. */
export type TradeSide = 'from' | 'to'
export const otherSide = (side: TradeSide): TradeSide => (side === 'from' ? 'to' : 'from')

/** Lo que se puede hacer con un intercambio sin cambiar la oferta ni la lista de nadie. */
export const TRADE_ACTIONS = ['accept', 'reject', 'withdraw', 'cancel'] as const
export type TradeAction = (typeof TRADE_ACTIONS)[number]

/** Lo que se hace después de aceptarlo: «ya lo hicimos», deshacer eso en su lista, «no se hizo». */
export const SETTLE_ACTIONS = ['confirm', 'undo', 'not_done'] as const
export type SettleAction = (typeof SETTLE_ACTIONS)[number]

/** Por qué se reporta: lo de los comentarios y, además, que engaña en los cambios (`cheat`). */
export const TRADE_REPORT_REASONS = [...REPORT_REASONS, 'cheat'] as const
export type TradeReportReason = (typeof TRADE_REPORT_REASONS)[number]
export const isTradeReportReason = (value: unknown): value is TradeReportReason =>
  (TRADE_REPORT_REASONS as readonly unknown[]).includes(value)

/** Cuántas tenía alguien de un alma y cuántas le quedan. */
export type SoulChange = { monsterId: number; before: number; after: number }

const clampCount = (n: number) => Math.min(SOUL_COUNT_MAX, Math.max(0, n))

/**
 * Lo que cambia en la lista de quien confirma, solo lo que cambia de verdad. Con Premium se suma lo
 * que recibe y se resta lo que da. Sin él no hay contador: se marca lo que le faltaba, y lo que da
 * sigue marcado, porque no se sabe si le queda otra.
 */
export function confirmChanges(
  { gives, gets }: { gives: readonly TradeSoul[]; gets: readonly TradeSoul[] },
  counts: ReadonlyMap<number, number>,
  premium: boolean,
): SoulChange[] {
  const difference = new Map<number, number>()
  const add = (monsterId: number, n: number) =>
    difference.set(monsterId, (difference.get(monsterId) ?? 0) + n)
  for (const { monsterId, quantity } of gets) add(monsterId, premium ? quantity : 1)
  if (premium) for (const { monsterId, quantity } of gives) add(monsterId, -quantity)
  return [...difference]
    .map(([monsterId, n]) => {
      const before = counts.get(monsterId) ?? 0
      const after = premium ? clampCount(before + n) : Math.max(before, 1)
      return { monsterId, before, after }
    })
    .filter(({ before, after }) => before !== after)
    .sort((a, b) => a.monsterId - b.monsterId)
}

/**
 * Lo mismo al revés sobre lo que hay ahora: devuelve la diferencia, no el número de antes, porque
 * pudo cambiar desde entonces.
 */
export const undoChanges = (
  changes: readonly SoulChange[],
  counts: ReadonlyMap<number, number>,
): SoulChange[] =>
  changes.map(({ monsterId, before, after }) => {
    const now = counts.get(monsterId) ?? 0
    return { monsterId, before: now, after: clampCount(now + before - after) }
  })

/** Si dos lados leídos con `parseSide` (ordenados y sin repetir) son iguales. */
export const sameSouls = (one: readonly TradeSoul[], other: readonly TradeSoul[]): boolean =>
  one.length === other.length &&
  one.every((soul, i) => {
    const { monsterId, quantity } = other[i]!
    return soul.monsterId === monsterId && soul.quantity === quantity
  })

type Dated = { status: TradeStatus; expiresAt: Date }

/** El estado en `now`: caducar es comparar la fecha, no hay ningún proceso que lo escriba. */
export function tradeState({ status, expiresAt }: Dated, now: number): TradeStatus {
  if (now < expiresAt.getTime()) return status
  if (status === 'open') return 'expired'
  return status === 'accepted' ? 'unconfirmed' : status
}

/** Si en ese estado aún se escribe. Lo demás que se cerró solo se lee. */
export const isTalking = (state: TradeStatus): boolean =>
  state === 'open' || state === 'accepted' || state === 'disputed'

/**
 * En qué momento está: `live`, sigue en marcha; `closed`, terminó y sus dos personas aún pueden leer
 * la conversación; `gone`, ya no la lee nadie y toca borrarlo.
 */
export type TradePhase = 'live' | 'closed' | 'gone'
export function tradePhase(trade: Dated & { closedAt: Date | null }, now: number): TradePhase {
  const state = tradeState(trade, now)
  if (state === 'open' || state === 'accepted') return 'live'
  const over = now - (trade.closedAt ?? trade.expiresAt).getTime()
  return over < CLOSED_TRADE_MS ? 'closed' : 'gone'
}

/** Lo único que se dice de cuándo entró alguien: hoy, esta semana o nada. */
export type SeenBucket = 'today' | 'week' | null
export function seenBucket(seenAt: Date, now: number): SeenBucket {
  const ago = now - seenAt.getTime()
  if (ago < DAY) return 'today'
  return ago < 7 * DAY ? 'week' : null
}
