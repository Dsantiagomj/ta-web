// El tope diario de registros con correo y contraseña. Cada registro gasta al menos un correo
// de Resend (la verificación), y la cuota diaria del plan gratuito se reparte entre registros y
// cambios de clave o de correo (email-quota.ts). Google y Discord no mandan correo: no cuentan.
//
// El cupo del día tiene dos mitades. La primera es para cualquiera, hasta el tope por IP. La
// segunda se reserva a las redes que hoy no han registrado a nadie: una cuenta por red. Así el
// registro por correo sigue abierto para gente nueva aunque unas pocas redes registren mucho.
//
// Los contadores viven en `member_rate_limit` (sin migración), uno por día UTC para el total, la
// IP y la red, con el fin del día en `last_request` para que la limpieza de Better Auth no se los
// lleve antes. El cupo se toma en una transacción al empezar el registro, así que varios a la vez
// nunca pasan del tope, y al terminar se devuelve lo que no se gastó.
import { AsyncLocalStorage } from 'node:async_hooks'
import { randomUUID } from 'node:crypto'

import { and, count, eq, gte, inArray, sql } from '@payloadcms/db-postgres/drizzle'
import { captureException } from '@sentry/nextjs'
import type { BetterAuthPlugin, GenericEndpointContext } from 'better-auth'
import { APIError, createAuthMiddleware } from 'better-auth/api'

import { deviceHmac } from './devices'
import { memberAccount, memberRateLimit } from './schema'
import type { Drizzle } from './viewer'

type Env = Record<string, string | undefined>

export const DEFAULT_EMAIL_SIGN_UPS_PER_DAY = 50
export const DEFAULT_EMAIL_SIGN_UPS_PER_IP_PER_DAY = 10

const SIGN_UP_PATH = '/sign-up/email'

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

/** `MEMBERS_EMAIL_SIGNUPS_PER_IP_PER_DAY`, un entero de 1 en adelante; si no, 10. */
export function emailSignUpsPerIpPerDay(env: Env): number {
  const raw = env.MEMBERS_EMAIL_SIGNUPS_PER_IP_PER_DAY?.trim()
  if (!raw || !/^\d+$/.test(raw) || Number(raw) < 1) return DEFAULT_EMAIL_SIGN_UPS_PER_IP_PER_DAY
  return Number(raw)
}

export function startOfUtcDay(now: number): Date {
  const date = new Date(now)
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
}

/** Lo gastado hoy: en total y, si se sabe de dónde viene la petición, en su IP y en su red. */
export type SignUpUsage = { total: number; from: { ip: number; network: number } | null }

/**
 * Si cabe un registro más. Sin IP conocida (`from` nulo) solo entra en la primera mitad: no se
 * puede saber si es una red nueva, así que la reserva no es para ella.
 */
export function signUpFits(
  { total, from }: SignUpUsage,
  limits: { perDay: number; perIp: number },
): boolean {
  if (total >= limits.perDay) return false
  if (from && from.ip >= limits.perIp) return false
  const reserved = Math.floor(limits.perDay / 2)
  if (total < limits.perDay - reserved) return true
  return from !== null && from.network === 0
}

/**
 * La cubeta de una IP: la v4 tal cual y, en v6, sus primeros `groups` grupos. Con 4 es el /64,
 * como agrupa Better Auth; con 3, el /48, la red que un proveedor puede dar a un solo cliente.
 */
function ipBucket(ip: string, groups: 3 | 4): string {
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
  const all =
    tail === undefined
      ? start
      : [...start, ...Array(8 - start.length - end.length).fill('0'), ...end]
  return `${all
    .slice(0, groups)
    .map((group) => group.padStart(4, '0'))
    .join(':')}::/${groups * 16}`
}

/** Los contadores de un registro: el del día y, con IP, el de la IP y el de su red. */
export type SignUpKeys = {
  day: string
  from: { ip: string; network: string } | null
  /** La medianoche UTC siguiente, cuando dejan de contar. */
  expiresAt: number
}

const dayKeyOf = (day: Date) => `signup-day:${day.toISOString().slice(0, 10)}`

/** Las claves llevan un HMAC de la IP y de la red, nunca la dirección. */
export function signUpKeys(secret: string, ip: string | null, now: number): SignUpKeys {
  const day = startOfUtcDay(now)
  const date = day.toISOString().slice(0, 10)
  return {
    day: dayKeyOf(day),
    from: ip
      ? {
          ip: `signup-ip:${date}:${deviceHmac(secret, 'ip', ipBucket(ip, 4))}`,
          network: `signup-net:${date}:${deviceHmac(secret, 'ip', ipBucket(ip, 3))}`,
        }
      : null,
    expiresAt: day.getTime() + 24 * 60 * 60 * 1000,
  }
}

type Reader = Pick<Drizzle, 'select'>

async function readCounts(db: Reader, keys: string[]): Promise<Map<string, number>> {
  const rows = await db
    .select({ key: memberRateLimit.key, count: memberRateLimit.count })
    .from(memberRateLimit)
    .where(inArray(memberRateLimit.key, keys))
  return new Map(rows.map((row) => [row.key, row.count]))
}

/** Las cuentas con correo y contraseña creadas hoy (día UTC) que siguen existiendo. */
async function accountsToday(db: Reader, now: number): Promise<number> {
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

/**
 * El cupo gastado hoy (día UTC). Manda el contador; las cuentas de hoy son el mínimo, para que
 * el día en que el contador empieza a existir no arranque de cero.
 */
export async function emailSignUpsToday(db: Reader, now = Date.now()): Promise<number> {
  const day = dayKeyOf(startOfUtcDay(now))
  const [counts, accounts] = await Promise.all([readCounts(db, [day]), accountsToday(db, now)])
  return Math.max(counts.get(day) ?? 0, accounts)
}

/** Si hoy todavía se puede crear una cuenta con correo y contraseña. */
export async function emailSignUpOpen(db: Drizzle, env: Env, now = Date.now()): Promise<boolean> {
  const limit = emailSignUpsPerDay(env)
  if (limit === 0) return false
  return (await emailSignUpsToday(db, now)) < limit
}

async function usageOf(db: Reader, keys: SignUpKeys, total: number): Promise<SignUpUsage> {
  if (!keys.from) return { total, from: null }
  const counts = await readCounts(db, [keys.from.ip, keys.from.network])
  return {
    total,
    from: { ip: counts.get(keys.from.ip) ?? 0, network: counts.get(keys.from.network) ?? 0 },
  }
}

/**
 * Toma el cupo de un registro: comprueba y suma en una transacción que primero bloquea la fila
 * del día. Los registros a la vez se ponen en fila y cada uno cuenta ya al anterior.
 */
export async function takeSignUpSlot(
  db: Drizzle,
  keys: SignUpKeys,
  limits: { perDay: number; perIp: number },
  now = Date.now(),
): Promise<boolean> {
  const accounts = await accountsToday(db, now)
  return db.transaction(async (tx) => {
    const [day] = await tx
      .insert(memberRateLimit)
      .values({ id: randomUUID(), key: keys.day, count: accounts, lastRequest: keys.expiresAt })
      .onConflictDoUpdate({
        target: memberRateLimit.key,
        set: { count: sql`greatest(${memberRateLimit.count}, excluded.count)` },
      })
      .returning({ count: memberRateLimit.count })
    // Con la fila del día bloqueada, nadie más cambia los otros dos contadores.
    if (!signUpFits(await usageOf(tx, keys, day!.count), limits)) return false
    const all = [keys.day, ...(keys.from ? [keys.from.ip, keys.from.network] : [])]
    await tx
      .insert(memberRateLimit)
      .values(all.map((key) => ({ id: randomUUID(), key, count: 1, lastRequest: keys.expiresAt })))
      .onConflictDoUpdate({
        target: memberRateLimit.key,
        set: { count: sql`${memberRateLimit.count} + 1` },
      })
    return true
  })
}

/**
 * Devuelve un cupo tomado: entero, o solo el del día (la IP y la red siguen contando). Mismo
 * orden de bloqueo que al tomarlo.
 */
export async function returnSignUpSlot(
  db: Drizzle,
  keys: SignUpKeys,
  part: 'all' | 'day' = 'all',
): Promise<void> {
  const minusOne = { count: sql`greatest(${memberRateLimit.count} - 1, 0)` }
  await db.transaction(async (tx) => {
    await tx.update(memberRateLimit).set(minusOne).where(eq(memberRateLimit.key, keys.day))
    if (!keys.from || part === 'day') return
    await tx
      .update(memberRateLimit)
      .set(minusOne)
      .where(inArray(memberRateLimit.key, [keys.from.ip, keys.from.network]))
  })
}

const clientIp = (ctx: Pick<GenericEndpointContext, 'request' | 'headers'>) =>
  ctx.headers?.get('cf-connecting-ip') ?? ctx.request?.headers.get('cf-connecting-ip') ?? null

/** Lo que pasó con el cupo durante una petición. */
type Attempt = { taken?: SignUpKeys; accountCreated?: boolean }

/**
 * El tope en el servidor: la pantalla esconde el formulario, pero eso no frena a quien llama a
 * la API. Son tres piezas que `createMemberAuth` engancha:
 *
 * - `plugin` toma el cupo tras los términos y el nombre y antes que la beta: un correo de la
 *   lista, uno de fuera y uno ya registrado pasan por la misma puerta y reciben el mismo 403.
 * - `afterAccountCreate` (`account.create.after`) lo da por gastado.
 * - `handler` envuelve cada petición y, si no se creó la cuenta, devuelve lo que no se gastó.
 */
export function memberSignUpCap(db: Drizzle, env: Env) {
  const limits = { perDay: emailSignUpsPerDay(env), perIp: emailSignUpsPerIpPerDay(env) }
  const attempts = new AsyncLocalStorage<Attempt>()

  const plugin: BetterAuthPlugin = {
    id: 'member-sign-up-cap',
    hooks: {
      before: [
        {
          matcher: (context) => context.path === SIGN_UP_PATH,
          handler: createAuthMiddleware(async (ctx) => {
            const attempt = attempts.getStore()
            // Fuera de `handler` nadie devolvería el cupo.
            if (!attempt) throw new Error('El registro con correo pasa siempre por auth.handler')
            const now = Date.now()
            const keys = signUpKeys(ctx.context.secret, clientIp(ctx), now)
            if (!(await takeSignUpSlot(db, keys, limits, now))) {
              throw APIError.from('FORBIDDEN', SIGN_UP_CLOSED)
            }
            attempt.taken = keys
          }),
        },
      ],
    },
  }

  function afterAccountCreate(account: { providerId: string }): void {
    const attempt = attempts.getStore()
    if (attempt && account.providerId === 'credential') attempt.accountCreated = true
  }

  /**
   * Sin cuenta creada hay dos casos. Con un 200 (un correo ya registrado o fuera de la beta) no
   * salió ningún correo: vuelve el cupo del día, y la IP y la red cuentan como en cualquier
   * registro. Con un error vuelve entero.
   */
  async function settle({ taken, accountCreated }: Attempt, accepted: boolean): Promise<void> {
    if (!taken || accountCreated) return
    try {
      await returnSignUpSlot(db, taken, accepted ? 'day' : 'all')
    } catch (error) {
      // Sin devolverlo se pierde un registro del día; la respuesta no cambia por eso.
      captureException(error, { tags: { operation: 'sign-up-slot-return' } })
    }
  }

  function handler(handle: (request: Request) => Promise<Response>) {
    return async (request: Request): Promise<Response> => {
      const attempt: Attempt = {}
      let accepted = false
      try {
        const response = await attempts.run(attempt, () => handle(request))
        accepted = response.ok
        return response
      } finally {
        await settle(attempt, accepted)
      }
    }
  }

  return { plugin, afterAccountCreate, handler }
}
