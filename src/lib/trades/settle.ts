// Cerrar un cambio aceptado cuando ya se hizo, o no, en el juego (C2). Cada persona confirma solo lo
// suyo, y su confirmación cambia solo su lista. Mismos cerrojos y en el mismo orden que offers.ts.
import type { Drizzle } from '@/lib/members/viewer'

import { appliedOf, applyConfirm, applyUndo, ListFullError } from './changes'
import { currentSides, no, withTrade, type OfferOutcome, type Turn } from './offers'
import type { SettleAction } from './rules'

/** «Ya lo hicimos». Con la segunda confirmación queda hecho, y ya no se deshace. */
async function confirm({ tx, trade, side, at, ...turn }: Turn, own: Own): Promise<OfferOutcome> {
  if (turn.state !== 'accepted' || own.confirmed) return no('not_now')
  const progress = await applyConfirm(tx, trade.id, own, await currentSides(tx, trade, side), at)
  await turn.log('confirm')
  const saved = await turn.save({
    ...(side === 'from' ? { fromConfirmedAt: at } : { toConfirmedAt: at }),
    ...(own.otherConfirmed && { status: 'done', closedAt: at }),
  })
  return { ...saved, progress }
}

/**
 * Deshace en su lista lo que cambió al confirmar. En uno aceptado, además, deja de estar confirmado,
 * y la otra persona lo ve. En uno cerrado sin las dos confirmaciones solo cambia su lista: en la
 * conversación no queda nada escrito. Su lista es suya: también vale si un bloqueo ya no le deja verlo.
 */
async function undo({ tx, trade, side, at, ...turn }: Turn, own: Own): Promise<OfferOutcome> {
  if (!own.confirmed || trade.status === 'done') return no('not_now')
  const going = turn.state === 'accepted'
  const changes = await appliedOf(tx, trade.id, own.profileId)
  if (!going && changes.length === 0) return no('not_now')
  const progress = await applyUndo(tx, trade.id, own.profileId, changes, at)
  if (going) await turn.log('undo')
  const unconfirmed = side === 'from' ? { fromConfirmedAt: null } : { toConfirmedAt: null }
  return { ...(await turn.save(going ? unconfirmed : {})), progress, quiet: !going }
}

/** «No se hizo»: si la otra persona había confirmado, no coinciden; si no, se cancela y ya. */
async function notDone({ at, ...turn }: Turn, own: Own): Promise<OfferOutcome> {
  if (turn.state !== 'accepted' || own.confirmed) return no('not_now')
  await turn.log(own.otherConfirmed ? 'not_done' : 'cancel')
  return turn.save({ status: own.otherConfirmed ? 'disputed' : 'cancelled', closedAt: at })
}

type Own = { memberId: string; profileId: string; confirmed: boolean; otherConfirmed: boolean }
const RUN = { confirm, undo, not_done: notDone }

/** Confirma, deshace o dice que no se hizo. */
export async function settleTrade(
  db: Drizzle,
  memberId: string,
  id: string,
  { action, round }: { action: SettleAction; round: number },
  clock: () => number,
): Promise<OfferOutcome> {
  const how = { clock, publishes: false, ownList: action === 'undo' }
  try {
    return await withTrade(db, memberId, id, round, how, (turn) => {
      const { fromConfirmedAt, toConfirmedAt, fromProfileId, toProfileId } = turn.trade
      const [mine, theirs] =
        turn.side === 'from' ? [fromConfirmedAt, toConfirmedAt] : [toConfirmedAt, fromConfirmedAt]
      return RUN[action](turn, {
        memberId,
        profileId: turn.side === 'from' ? fromProfileId : toProfileId,
        confirmed: mine !== null,
        otherConfirmed: theirs !== null,
      })
    })
  } catch (error) {
    // Lanzarlo es lo que deshace la transacción: nada queda a medias.
    if (error instanceof ListFullError) return no('list_full')
    throw error
  }
}
