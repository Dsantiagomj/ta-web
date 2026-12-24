import { randomUUID } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres/drizzle'

import { reply } from '@/lib/http/reply'

import { memberRateLimit } from './schema'
import type { Drizzle } from './viewer'

export type RateLimit = { max: number; windowMs: number }

/**
 * Cuenta un uso en `member_rate_limit` (ventana fija); `false` si se pasó. `last_request` guarda
 * el fin de la ventana, no el uso: Better Auth borra de esa tabla lo que quedó atrás más de su
 * ventana más larga (una hora), y así nunca se lleva un contador vigente, dure lo que dure. Una
 * sola sentencia: sin carreras entre peticiones a la vez.
 */
export async function takeLimit(
  db: Drizzle,
  key: string,
  limit: RateLimit,
  now: number,
): Promise<boolean> {
  const expired = sql`${memberRateLimit.lastRequest} <= ${now}`
  const windowEnd = now + limit.windowMs
  const [row] = await db
    .insert(memberRateLimit)
    .values({ id: randomUUID(), key, count: 1, lastRequest: windowEnd })
    .onConflictDoUpdate({
      target: memberRateLimit.key,
      set: {
        count: sql`case when ${expired} then 1 else ${memberRateLimit.count} + 1 end`,
        lastRequest: sql`case when ${expired} then ${windowEnd}::bigint else ${memberRateLimit.lastRequest} end`,
      },
    })
    .returning({ count: memberRateLimit.count })
  return (row?.count ?? 1) <= limit.max
}

/** El 429 de un contador que se pasó: `Retry-After` dice su ventana entera, en segundos. */
export const rateLimited = (windowMs: number): Response =>
  reply(429, { error: 'rate_limited' }, { 'Retry-After': String(Math.ceil(windowMs / 1000)) })

/** Un contador de cada miembro. Su fila en la base es `<key>:<miembro>`. */
export type MemberLimit = RateLimit & { key: string }

/** Cuenta un uso del miembro: `null` si cabe, o el 429. */
export async function overLimit(
  db: Drizzle,
  memberId: string,
  limit: MemberLimit,
  now: number,
): Promise<Response | null> {
  const fits = await takeLimit(db, `${limit.key}:${memberId}`, limit, now)
  return fits ? null : rateLimited(limit.windowMs)
}

/**
 * Las peticiones de un miembro al progreso, los personajes, las notas, los grupos y el equipo,
 * todas juntas. Better Auth nunca usa esa clave.
 */
export const SHARED_LIMIT = { key: 'progress', max: 120, windowMs: 60_000 } as const
