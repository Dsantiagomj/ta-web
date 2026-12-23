// El tope diario de registros con correo y contraseña. Cada registro gasta al menos un correo
// de Resend (la verificación), y la cuota diaria del plan gratuito se reparte entre registros y
// cambios de clave o de correo (email-quota.ts). Google y Discord no mandan correo: no cuentan.
//
// La cuenta sale de la base, no de un contador aparte: cuentas `credential` creadas desde la
// medianoche UTC (el día de la cuota de Resend). Dos registros a la vez justo en el tope pueden
// pasar los dos; el tope es un freno de cuota, no un contrato.
import { and, count, eq, gte } from '@payloadcms/db-postgres/drizzle'
import type { BetterAuthPlugin, GenericEndpointContext } from 'better-auth'
import { APIError, createAuthMiddleware } from 'better-auth/api'

import { deviceHmac } from './devices'
import { incrementIn } from './email-quota'
import { memberAccount, memberRateLimit } from './schema'
import type { Drizzle } from './viewer'

type Env = Record<string, string | undefined>

export const DEFAULT_EMAIL_SIGN_UPS_PER_DAY = 50
export const DEFAULT_EMAIL_SIGN_UPS_PER_IP_PER_DAY = 10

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

/** `MEMBERS_EMAIL_SIGNUPS_PER_IP_PER_DAY`, un entero de 1 en adelante; si no, 10. */
export function emailSignUpsPerIpPerDay(env: Env): number {
  const raw = env.MEMBERS_EMAIL_SIGNUPS_PER_IP_PER_DAY?.trim()
  if (!raw || !/^\d+$/.test(raw) || Number(raw) < 1) return DEFAULT_EMAIL_SIGN_UPS_PER_IP_PER_DAY
  return Number(raw)
}

// El tope por IP: una sola IP no puede gastar el tope global (50 al día) rotando dentro del
// límite de Better Auth (3 registros por 10 minutos). Cuenta las cuentas con correo y clave que
// esa IP creó hoy (día UTC), en `member_rate_limit` con una clave por IP y día (la misma tabla
// y el mismo `incrementIn` que la cuota de Resend, email-quota.ts). La clave lleva un HMAC de
// la IP, nunca la IP. Se mira antes de crear y se cuenta al crear la cuenta: un registro
// rechazado (términos, clave filtrada, correo repetido) no gasta nada. `last_request` es el fin
// del día, así que la limpieza de Better Auth borra la fila cuando ya no cuenta.

/** La cubeta de una IP: la v4 tal cual y, en v6, el /64 (Better Auth también agrupa así). */
function ipBucket(ip: string): string {
  const bare = ip.trim().split('%')[0]!.toLowerCase()
  const mapped = /^(?:0{0,4}:){2}ffff:(\d{1,3}(?:\.\d{1,3}){3})$/.exec(bare)
  if (mapped) return mapped[1]!
  if (!bare.includes(':')) return bare
  const parts = bare.split('::')
  const [head = '', tail] = parts
  const start = head ? head.split(':') : []
  const end = tail ? tail.split(':') : []
  // Una dirección malformada (dos «::», más de 8 grupos) cuenta como su propio texto: el
  // registro nunca falla por la forma de la IP.
  if (parts.length > 2 || start.length + end.length > 8) return bare
  const groups =
    tail === undefined
      ? start
      : [...start, ...Array(8 - start.length - end.length).fill('0'), ...end]
  return `${groups
    .slice(0, 4)
    .map((group) => group.padStart(4, '0'))
    .join(':')}::/64`
}

/** La clave del contador de una IP hoy y cuándo caduca (la medianoche UTC siguiente). */
export function ipSignUpKey(secret: string, ip: string, now: number) {
  const day = startOfUtcDay(now)
  return {
    key: `signup-ip:${day.toISOString().slice(0, 10)}:${deviceHmac(secret, 'ip', ipBucket(ip))}`,
    expiresAt: day.getTime() + 24 * 60 * 60 * 1000,
  }
}

const clientIp = (ctx: Pick<GenericEndpointContext, 'request' | 'headers'>) =>
  ctx.headers?.get('cf-connecting-ip') ?? ctx.request?.headers.get('cf-connecting-ip') ?? null

/**
 * El tope por IP en el servidor. Sin IP (solo fuera de producción: `withTrustedClientIp` deja la
 * de Railway) no hay a quién contar y se deja pasar. Responde lo mismo que el tope global
 * (`SIGN_UP_CLOSED`, que la pantalla ya traduce) y va en el mismo sitio, antes que la beta.
 * `afterAccountCreate` va en `databaseHooks.account.create.after`: cuenta solo las cuentas con
 * correo y clave, así Google y Discord no gastan nada.
 */
export function memberSignUpIpCap(db: Drizzle, env: Env) {
  const limit = emailSignUpsPerIpPerDay(env)

  const plugin: BetterAuthPlugin = {
    id: 'member-sign-up-ip-cap',
    hooks: {
      before: [
        {
          matcher: (context) => context.path === '/sign-up/email',
          handler: createAuthMiddleware(async (ctx) => {
            const ip = clientIp(ctx)
            if (!ip) return
            const { key } = ipSignUpKey(ctx.context.secret, ip, Date.now())
            const [row] = await db
              .select({ total: memberRateLimit.count })
              .from(memberRateLimit)
              .where(eq(memberRateLimit.key, key))
            if ((row?.total ?? 0) >= limit) {
              throw APIError.from('FORBIDDEN', {
                code: SIGN_UP_CLOSED.code,
                message: 'Email sign-up is closed for today from this address',
              })
            }
          }),
        },
      ],
    },
  }

  async function afterAccountCreate(
    account: { providerId: string },
    ctx: GenericEndpointContext | null,
  ): Promise<void> {
    if (!ctx || account.providerId !== 'credential') return
    const ip = clientIp(ctx)
    if (!ip) return
    try {
      const { key, expiresAt } = ipSignUpKey(ctx.context.secret, ip, Date.now())
      await incrementIn(db)(key, expiresAt)
    } catch (error) {
      // Contar nunca tumba un registro que ya creó la cuenta.
      console.error(
        `No se pudo contar el registro de una IP (${error instanceof Error ? error.name : 'Error'})`,
      )
    }
  }

  return { plugin, afterAccountCreate }
}
