// La lista de guías guardadas de un miembro (PREM-14, S25). Solo la base: quién puede guardar lo
// decide http.ts.
import { and, count, desc, eq, sql } from '@payloadcms/db-postgres/drizzle'

import { memberSavedGuide } from '@/lib/members/schema'
import type { Drizzle } from '@/lib/members/viewer'

/** Tope de guías por cuenta: muchas más de las que alguien sigue a la vez. */
export const SAVED_GUIDES_MAX = 200

export type SavedGuideRow = { guideId: number; savedAt: Date; seenAt: Date }

/** Las guardadas del miembro, la más reciente primero. */
export async function savedGuidesOf(db: Drizzle, memberId: string): Promise<SavedGuideRow[]> {
  return db
    .select({
      guideId: memberSavedGuide.guideId,
      savedAt: memberSavedGuide.savedAt,
      seenAt: memberSavedGuide.seenAt,
    })
    .from(memberSavedGuide)
    .where(eq(memberSavedGuide.memberId, memberId))
    .orderBy(desc(memberSavedGuide.savedAt), desc(memberSavedGuide.guideId))
}

export type SaveOutcome = 'created' | 'exists' | 'limit'

/** Guarda la guía. Si ya estaba, no la repite ni le cambia la fecha. */
export async function saveGuide(
  db: Drizzle,
  memberId: string,
  guideId: number,
  now: Date,
): Promise<SaveOutcome> {
  return db.transaction(async (tx) => {
    // El recuento y la inserción comparten turno incluso si son dos guías distintas.
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext(${`member-saved-guides:${memberId}`}))`,
    )
    const mine = eq(memberSavedGuide.memberId, memberId)
    const [existing] = await tx
      .select({ guideId: memberSavedGuide.guideId })
      .from(memberSavedGuide)
      .where(and(mine, eq(memberSavedGuide.guideId, guideId)))
    if (existing) return 'exists'
    const [{ total }] = await tx.select({ total: count() }).from(memberSavedGuide).where(mine)
    if (total >= SAVED_GUIDES_MAX) return 'limit'
    const inserted = await tx
      .insert(memberSavedGuide)
      .values({ memberId, guideId, savedAt: now, seenAt: now })
      .onConflictDoNothing()
      .returning({ guideId: memberSavedGuide.guideId })
    return inserted.length > 0 ? 'created' : 'exists'
  })
}

/** Quita la guía de la lista del miembro; sin la fila, no hace nada. */
export async function removeGuide(db: Drizzle, memberId: string, guideId: number): Promise<void> {
  await db
    .delete(memberSavedGuide)
    .where(and(eq(memberSavedGuide.memberId, memberId), eq(memberSavedGuide.guideId, guideId)))
}

/** Marca la guía como abierta ahora; sin la fila, no hace nada. */
export async function markSeen(
  db: Drizzle,
  memberId: string,
  guideId: number,
  now: Date,
): Promise<void> {
  await db
    .update(memberSavedGuide)
    .set({ seenAt: now })
    .where(and(eq(memberSavedGuide.memberId, memberId), eq(memberSavedGuide.guideId, guideId)))
}
