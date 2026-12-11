import { randomUUID } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres/drizzle'

import { alertSentry } from '@/lib/monitoring/alert'

import { memberRateLimit } from './schema'
import { memberDb, type Drizzle } from './viewer'

// OPS-4: cuenta los correos que esta app manda de verdad por Resend (no los del buzón de las
// pruebas ni los de un transporte fijado) por día y por mes UTC, y avisa a Sentry al 70 % y al
// 100 % del plan gratuito (100 al día, 3.000 al mes).
//
// La cuenta es un MÍNIMO: la cuota de Resend la comparte esta cuenta con otra app
// (`rumbo.dsmj.dev`), así que Resend puede estar más lleno de lo que dice este contador.
//
// Dónde vive: en `member_rate_limit`, con claves `email-quota:d:AAAA-MM-DD` y `email-quota:m:AAAA-MM`
// (Better Auth usa IP+ruta y `progress:` usa el miembro: nunca chocan). Su limpieza borra las filas con
// `last_request` menor que ahora menos su ventana más larga; aquí `last_request` es el FIN del periodo
// (futuro), así que la fila vive todo el día o el mes y se limpia sola después. Sin migración.
export const QUOTA_LIMITS = { day: 100, month: 3000 } as const
const WARN_RATIO = 0.7

export type QuotaScope = keyof typeof QUOTA_LIMITS
export type QuotaLevel = 'warning' | 'full'

export interface QuotaAlert {
  scope: QuotaScope
  level: QuotaLevel
  count: number
  limit: number
}

/** `warning` justo en el envío que llega al 70 %, `full` en el que llega al límite; si no, nada. */
export function quotaCrossing(count: number, limit: number): QuotaLevel | undefined {
  if (count === limit) return 'full'
  if (count === Math.ceil(limit * WARN_RATIO)) return 'warning'
  return undefined
}

export function quotaKeys(now: number) {
  const date = new Date(now)
  const y = date.getUTCFullYear()
  const m = date.getUTCMonth()
  const d = date.getUTCDate()
  const pad = (n: number) => String(n).padStart(2, '0')
  return {
    day: { key: `email-quota:d:${y}-${pad(m + 1)}-${pad(d)}`, expiresAt: Date.UTC(y, m, d + 1) },
    month: { key: `email-quota:m:${y}-${pad(m + 1)}`, expiresAt: Date.UTC(y, m + 1, 1) },
  }
}

type Increment = (key: string, expiresAt: number) => Promise<number>

/** Suma uno a la fila de `key` en una sola sentencia (sin carreras) y devuelve la cuenta. */
export function incrementIn(db: Drizzle): Increment {
  return async (key, expiresAt) => {
    const [row] = await db
      .insert(memberRateLimit)
      .values({ id: randomUUID(), key, count: 1, lastRequest: expiresAt })
      .onConflictDoUpdate({
        target: memberRateLimit.key,
        set: { count: sql`${memberRateLimit.count} + 1` },
      })
      .returning({ count: memberRateLimit.count })
    return row?.count ?? 1
  }
}

function sendQuotaAlert({ scope, level, count, limit }: QuotaAlert): void {
  alertSentry({
    message: `Cuota de Resend: ${level === 'full' ? '100' : '70'} % del plan ${scope === 'day' ? 'diario' : 'mensual'} (${count} de ${limit}, mínimo: la cuota se comparte con otra app)`,
    level: level === 'full' ? 'error' : 'warning',
    tags: { 'correo.quota': scope, 'correo.quota.level': level },
    fingerprint: ['correo-quota', scope, level],
    extra: { count, limit },
  })
}

export interface QuotaDeps {
  increment: Increment
  alert?: (alert: QuotaAlert) => void
  now?: () => number
}

/** Cuenta un envío real y avisa si cruza un umbral. Lanza si la base falla: usa `countResendSend`. */
export async function recordResendSend({
  increment,
  alert = sendQuotaAlert,
  now = Date.now,
}: QuotaDeps): Promise<void> {
  const keys = quotaKeys(now())
  for (const scope of ['day', 'month'] as const) {
    const count = await increment(keys[scope].key, keys[scope].expiresAt)
    const level = quotaCrossing(count, QUOTA_LIMITS[scope])
    if (level) alert({ scope, level, count, limit: QUOTA_LIMITS[scope] })
  }
}

/**
 * El contador que llama el envío real: nunca lanza, para que contar jamás tumbe un correo.
 * Un fallo queda en el registro sin datos del miembro.
 */
export async function countResendSend(deps?: Partial<QuotaDeps>): Promise<void> {
  try {
    const increment = deps?.increment ?? incrementIn(await memberDb())
    await recordResendSend({ ...deps, increment })
  } catch (error) {
    console.error(
      `No se pudo contar un correo de Resend para la cuota (${error instanceof Error ? error.name : 'Error'})`,
    )
  }
}
