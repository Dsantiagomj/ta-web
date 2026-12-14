// El tope diario de registros con correo y contraseña. Cada registro gasta al menos un correo
// de Resend (la verificación), y la cuota diaria del plan gratuito se reparte entre registros y
// cambios de clave o de correo (email-quota.ts). Google y Discord no mandan correo: no cuentan.
//
// La cuenta sale de la base, no de un contador aparte: cuentas `credential` creadas desde la
// medianoche UTC (el día de la cuota de Resend). Dos registros a la vez justo en el tope pueden
// pasar los dos; el tope es un freno de cuota, no un contrato.
import { and, count, eq, gte } from '@payloadcms/db-postgres/drizzle'
import type { BetterAuthPlugin } from 'better-auth'
import { APIError, createAuthMiddleware } from 'better-auth/api'

import { memberAccount } from './schema'
import type { Drizzle } from './viewer'

type Env = Record<string, string | undefined>

export const DEFAULT_EMAIL_SIGN_UPS_PER_DAY = 50

/** El rechazo de un registro con el tope alcanzado; `auth-strings.ts` traduce el código. */
export const SIGN_UP_CLOSED = {
  code: 'SIGN_UP_CLOSED',
  message: 'Email sign-up is closed for today',
}

/** `MEMBERS_EMAIL_SIGNUPS_PER_DAY`, un entero de 0 en adelante (0 cierra); si no, 50. */
export function emailSignUpsPerDay(env: Env): number {
  const raw = env.MEMBERS_EMAIL_SIGNUPS_PER_DAY?.trim()
  if (!raw || !/^\d+$/.test(raw)) return DEFAULT_EMAIL_SIGN_UPS_PER_DAY
  return Number(raw)
}

export function startOfUtcDay(now: number): Date {
  const date = new Date(now)
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
}

/** Las cuentas con correo y contraseña creadas hoy (día UTC). */
export async function emailSignUpsToday(db: Drizzle, now = Date.now()): Promise<number> {
  const [row] = await db
    .select({ total: count() })
    .from(memberAccount)
    .where(
      and(
        eq(memberAccount.providerId, 'credential'),
        gte(memberAccount.createdAt, startOfUtcDay(now)),
      ),
    )
  return row?.total ?? 0
}

/** Si hoy todavía se puede crear una cuenta con correo y contraseña. */
export async function emailSignUpOpen(db: Drizzle, env: Env, now = Date.now()): Promise<boolean> {
  const limit = emailSignUpsPerDay(env)
  if (limit === 0) return false
  return (await emailSignUpsToday(db, now)) < limit
}

/**
 * El tope en el servidor: la pantalla esconde el formulario, pero eso no frena a quien llama a
 * la API. Va después de los términos y el nombre y antes que la beta, para que un correo de la
 * lista y uno de fuera reciban el mismo 403.
 */
export function memberSignUpCap(isOpen: () => Promise<boolean>): BetterAuthPlugin {
  return {
    id: 'member-sign-up-cap',
    hooks: {
      before: [
        {
          matcher: (context) => context.path === '/sign-up/email',
          handler: createAuthMiddleware(async () => {
            if (!(await isOpen())) throw APIError.from('FORBIDDEN', SIGN_UP_CLOSED)
          }),
        },
      ],
    },
  }
}
