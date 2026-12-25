// La lista de guías guardadas de un miembro (PREM-14, S25). Solo la base: quién puede guardar lo
// decide http.ts.
import { createHash } from 'node:crypto'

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

/** Una clave de la lista, que cambia si cambian sus guías o la dirección de alguna; vacía, ''. */
export function savedGuidesKey(guides: { id: number; slug: string }[]): string {
  if (guides.length === 0) return ''
  const text = guides
    .map(({ id, slug }) => `${id}:${slug}`)
    .sort()
    .join(' ')
  return createHash('sha256').update(text).digest('base64url').slice(0, 16)
}

/**
 * Lo que /api/me dice de las guardadas publicadas: la clave de la lista y si Torre cambió alguna
 * desde la última visita (PREM-13).
 */
export async function savedGuidesNews(
  db: Drizzle,
  memberId: string,
): Promise<{ key: string; updated: boolean }> {
  const { rows } = await db.execute<{ id: number; slug: string; updated: boolean }>(sql`
    SELECT g.id, g.slug, coalesce(g.content_updated_at > s.seen_at, false) AS updated
    FROM member_saved_guide s
    JOIN quest_guides g ON g.id = s.guide_id AND g._status = 'published'
    WHERE s.member_id = ${memberId}`)
  return { key: savedGuidesKey(rows), updated: rows.some((guide) => guide.updated) }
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
