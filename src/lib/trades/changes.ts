// Lo que confirmar un cambio de almas hace en la lista de quien confirma (C2): leerlo, guardarlo y
// deshacerlo. Se guarda con `writeEntries`, el mismo código que recibe lo que marca el navegador, y
// lo que devuelve son sus entradas: la página las aplica a su progreso, que si no volvería a subir lo
// de antes.
import { and, asc, eq, inArray, isNull } from '@payloadcms/db-postgres/drizzle'

import { premiumOf } from '@/lib/members/groups'
import { canWriteProfile } from '@/lib/members/profiles'
import { writeEntries, type ProgressEntry } from '@/lib/members/progress'
import { memberProgress, memberTradeChange } from '@/lib/members/schema'
import type { Drizzle } from '@/lib/members/viewer'

import { confirmChanges, undoChanges, type SoulChange, type TradeSoul } from './rules'

/** Un personaje y su dueño. */
type Owner = { memberId: string; profileId: string }
type Sides = { gives: TradeSoul[]; gets: TradeSoul[] }

/** Lo que cambió en un personaje, como lo da `GET /api/progress`. */
export type ProgressChange = { profile: string; entries: ProgressEntry[] }

/** La lista del personaje llegó al tope de filas (`MAX_ROWS_PER_PROFILE`): nada se guarda. */
export class ListFullError extends Error {}

/** Cuántas tiene de cada alma y la hora de cada fila, también la de las que quitó. */
async function countsOf(db: Drizzle, profileId: string, souls: readonly number[]) {
  const rows = await db
    .select()
    .from(memberProgress)
    .where(
      and(
        eq(memberProgress.profileId, profileId),
        eq(memberProgress.kind, 'soul'),
        inArray(memberProgress.key, souls.map(String)),
      ),
    )
  return {
    times: new Map(rows.map((row) => [Number(row.key), row.at])),
    counts: new Map(
      rows
        .filter((row) => !row.removed)
        .map((row) => [Number(row.key), (row.value as { n?: number }).n ?? 1]),
    ),
  }
}
type Stored = Awaited<ReturnType<typeof countsOf>>

/** Guarda esos cambios. La hora gana siempre a la guardada, que puede ir unos minutos adelantada. */
async function write(
  db: Drizzle,
  profileId: string,
  changes: readonly SoulChange[],
  { times }: Stored,
  now: Date,
): Promise<ProgressChange> {
  const entries = changes.map(({ monsterId, after }): ProgressEntry => {
    const live = after > 1 ? { n: after } : true
    return {
      kind: 'soul',
      key: String(monsterId),
      value: after === 0 ? {} : live,
      at: Math.max(now.getTime(), (times.get(monsterId) ?? 0) + 1),
      removed: after === 0,
    }
  })
  if (entries.length > 0 && (await writeEntries(db, profileId, entries)).full) {
    throw new ListFullError()
  }
  return { profile: profileId, entries }
}

/**
 * Lo que cambiaría en su lista al confirmar. Un personaje de solo lectura (sin Premium, todos menos
 * el primero) confirma igual, pero su lista no cambia.
 */
async function plan(db: Drizzle, { memberId, profileId }: Owner, sides: Sides, now: Date) {
  const premium = await premiumOf(db, memberId, now)
  const souls = [...sides.gives, ...sides.gets].map((soul) => soul.monsterId)
  const stored = await countsOf(db, profileId, souls)
  const writable = await canWriteProfile(memberId, profileId, premium, db)
  return { stored, changes: writable ? confirmChanges(sides, stored.counts, premium) : [] }
}
export const previewOf = async (...args: Parameters<typeof plan>): Promise<SoulChange[]> =>
  (await plan(...args)).changes

/** Lo que su confirmación cambió y no ha deshecho. */
export const appliedOf = (db: Drizzle, tradeId: string, profileId: string): Promise<SoulChange[]> =>
  db
    .select({
      monsterId: memberTradeChange.monsterId,
      before: memberTradeChange.before,
      after: memberTradeChange.after,
    })
    .from(memberTradeChange)
    .where(applied(tradeId, profileId))
    .orderBy(asc(memberTradeChange.monsterId))
const applied = (tradeId: string, profileId: string) =>
  and(
    eq(memberTradeChange.tradeId, tradeId),
    eq(memberTradeChange.profileId, profileId),
    isNull(memberTradeChange.undoneAt),
  )

/**
 * Cambia su lista y apunta qué cambió, para deshacerlo. Con el personaje ya bloqueado: lee lo que
 * tiene ahora, no lo que enseñaba la página. Lo de una vez anterior, ya deshecha, se va.
 */
export async function applyConfirm(
  tx: Drizzle,
  tradeId: string,
  owner: Owner,
  sides: Sides,
  now: Date,
): Promise<ProgressChange> {
  const { profileId } = owner
  const { stored, changes } = await plan(tx, owner, sides, now)
  const progress = await write(tx, profileId, changes, stored, now)
  await tx
    .delete(memberTradeChange)
    .where(and(eq(memberTradeChange.tradeId, tradeId), eq(memberTradeChange.profileId, profileId)))
  if (changes.length > 0) {
    await tx
      .insert(memberTradeChange)
      .values(changes.map((change) => ({ tradeId, profileId, ...change })))
  }
  return progress
}

/**
 * Devuelve a su lista lo que cambió su confirmación, también en un personaje que ya es de solo
 * lectura: no apunta nada nuevo, quita lo que apuntó la web. Con el personaje ya bloqueado.
 */
export async function applyUndo(
  tx: Drizzle,
  tradeId: string,
  profileId: string,
  changes: readonly SoulChange[],
  now: Date,
): Promise<ProgressChange> {
  const stored = await countsOf(
    tx,
    profileId,
    changes.map((change) => change.monsterId),
  )
  const back = undoChanges(changes, stored.counts).filter(({ before, after }) => before !== after)
  const progress = await write(tx, profileId, back, stored, now)
  await tx.update(memberTradeChange).set({ undoneAt: now }).where(applied(tradeId, profileId))
  return progress
}
