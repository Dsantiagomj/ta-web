// A quién se le dice en vivo que algo cambió en un intercambio (src/lib/live/hub.ts): a la otra
// persona, si aún puede verlo. Se llama con la escritura ya confirmada. Bloquear y reportar no avisan: que
// algo desaparezca en ese momento diría que hubo un bloqueo. Del panel, solo lo que hace con un mensaje.
import { and, eq, or } from '@payloadcms/db-postgres/drizzle'

import { announcer } from '@/lib/conversations/announce'
import { memberTrade } from '@/lib/members/schema'
import type { Drizzle } from '@/lib/members/viewer'

import { TRADES_TOPIC } from './limits'
import { mineAt } from './mine'

async function audienceOf(db: Drizzle, id: string, by: string, now: number): Promise<string[]> {
  const { fromMemberId, toMemberId } = memberTrade
  const [trade] = await db
    .select({ from: fromMemberId, to: toMemberId })
    .from(memberTrade)
    .where(and(eq(memberTrade.id, id), or(eq(fromMemberId, by), eq(toMemberId, by))))
  if (!trade) return []
  const other = trade.from === by ? trade.to : trade.from
  const [seen] = await db
    .select({ id: memberTrade.id })
    .from(memberTrade)
    .where(and(eq(memberTrade.id, id), mineAt(other, new Date(now))))
  return seen ? [other] : []
}

/** El panel ocultó, volvió a mostrar o borró un mensaje: a los dos, si aún ven el intercambio. */
export const announceModerated = async (db: Drizzle, id: string, now: number): Promise<void> => {
  const { fromMemberId, toMemberId } = memberTrade
  const audience = async () => {
    const [trade] = await db
      .select({ from: fromMemberId, to: toMemberId })
      .from(memberTrade)
      .where(eq(memberTrade.id, id))
    if (!trade) return []
    const { from, to } = trade
    return (await Promise.all([audienceOf(db, id, to, now), audienceOf(db, id, from, now)])).flat()
  }
  ;(await announcer({ topic: TRADES_TOPIC, id }, audience, 'trades-announce'))()
}

/** Lo que hizo `by` en el intercambio `id`. */
export const announce = async (
  db: Drizzle,
  { id, by, now }: { id: string; by: string; now: number },
): Promise<void> =>
  (
    await announcer(
      { topic: TRADES_TOPIC, id },
      () => audienceOf(db, id, by, now),
      'trades-announce',
    )
  )()
