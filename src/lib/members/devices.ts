// Los dispositivos de los miembros: con cuántas cuentas se registra un mismo navegador. La
// cookie `ta-device` (un id al azar, HttpOnly, solo de este sitio) marca el navegador; cada
// registro y cada sesión dejan en `member_device` un HMAC de ese id y otro de la IP, con el
// secreto de Better Auth, nunca los valores. Sin huella del navegador: borrar las cookies o una
// ventana privada se lo salta, y no se pretende más. Es un freno para quien abre cuentas de más
// para tener más personajes, y el panel ve el resto (/admin/dispositivos).
import { createHmac, randomBytes, randomUUID } from 'node:crypto'

import { and, count, eq, gt, lte, sql } from '@payloadcms/db-postgres/drizzle'
import type { BetterAuthPlugin, GenericEndpointContext } from 'better-auth'
import { APIError, createAuthMiddleware } from 'better-auth/api'

import { member, memberDevice, memberRateLimit } from './schema'
import type { SettleAttempt, SignUpAttempt, SignUpAttempts } from './sign-up-attempt'
import type { Drizzle } from './viewer'

type Env = Record<string, string | undefined>

export const DEVICE_COOKIE = 'ta-device'
/** El máximo que guardan los navegadores (400 días). */
const DEVICE_MAX_AGE_SECONDS = 400 * 24 * 60 * 60
const DEVICE_ID = /^[A-Za-z0-9_-]{43}$/
const DAY_MS = 24 * 60 * 60 * 1000
/** Cuántos días cuenta un registro para el límite del dispositivo. */
export const DEVICE_WINDOW_DAYS = 30
export const DEFAULT_SIGN_UPS_PER_DEVICE = 3

/** El rechazo de un registro desde un navegador lleno; `auth-strings.ts` traduce el código. */
export const DEVICE_SIGN_UP_LIMIT = {
  code: 'DEVICE_SIGN_UP_LIMIT',
  message: 'Too many accounts were created on this device',
}

/** `MEMBERS_SIGNUPS_PER_DEVICE`, un entero de 1 en adelante; si no, 3. */
export function signUpsPerDevice(env: Env): number {
  const raw = env.MEMBERS_SIGNUPS_PER_DEVICE?.trim()
  if (!raw || !/^\d+$/.test(raw) || Number(raw) < 1) return DEFAULT_SIGN_UPS_PER_DEVICE
  return Number(raw)
}

/** HMAC-SHA256 en base64url; `kind` separa los ids de dispositivo, las IP y los correos. */
export function deviceHmac(secret: string, kind: 'device' | 'ip' | 'email', value: string): string {
  return createHmac('sha256', secret).update(`${kind}:${value}`).digest('base64url')
}

/** El id de la cookie `ta-device` de una cabecera `Cookie`, si es uno de los nuestros. */
export function deviceIdFrom(cookieHeader: string | null | undefined): string | undefined {
  if (!cookieHeader) return undefined
  for (const part of cookieHeader.split(';')) {
    const [name, ...rest] = part.trim().split('=')
    if (name !== DEVICE_COOKIE) continue
    const value = rest.join('=')
    return DEVICE_ID.test(value) ? value : undefined
  }
  return undefined
}

type RequestContext = Pick<GenericEndpointContext, 'request' | 'headers'>

const header = (ctx: RequestContext, name: string) =>
  ctx.headers?.get(name) ?? ctx.request?.headers.get(name) ?? null

// Un navegador sin cookie recibe un id nuevo una sola vez por petición: los ganchos de la base
// (que guardan la fila) y el `after` (que pone la cookie) lo leen de aquí, por petición.
const assigned = new WeakMap<object, string>()

const keyOf = (ctx: RequestContext): object | undefined => ctx.request ?? ctx.headers

/** El id del dispositivo de la petición: el de la cookie o uno nuevo, el mismo toda la petición. */
export function deviceIdFor(ctx: RequestContext): string | undefined {
  const existing = deviceIdFrom(header(ctx, 'cookie'))
  if (existing) return existing
  const key = keyOf(ctx)
  if (!key) return undefined
  let id = assigned.get(key)
  if (!id) {
    id = randomBytes(32).toString('base64url')
    assigned.set(key, id)
  }
  return id
}

/** Las cuentas creadas en las últimas 30 jornadas desde un dispositivo. */
export async function deviceSignUps(
  db: Drizzle,
  deviceHash: string,
  now = Date.now(),
): Promise<number> {
  const [row] = await db
    .select({ total: count() })
    .from(memberDevice)
    .where(createdFrom(deviceHash, now))
  return row?.total ?? 0
}

const createdFrom = (deviceHash: string, now: number) =>
  and(
    eq(memberDevice.deviceHash, deviceHash),
    eq(memberDevice.signedUp, true),
    gt(memberDevice.createdAt, new Date(now - DEVICE_WINDOW_DAYS * DAY_MS)),
  )

/**
 * Los registros con correo de esas jornadas que respondieron bien sin crear cuenta, uno por
 * correo: ya estaba registrado o está fuera de la beta (`noteSignUp`).
 */
async function otherSignUps(db: Drizzle, deviceHash: string, now = Date.now()): Promise<number> {
  const [row] = await db
    .select({ total: count() })
    .from(memberRateLimit)
    .where(
      and(
        sql`starts_with(${memberRateLimit.key}, ${deviceKey(deviceHash)})`,
        gt(memberRateLimit.lastRequest, now),
      ),
    )
  return row?.total ?? 0
}

const DEVICE_KEY = 'signup-device:'
const deviceKey = (deviceHash: string, emailHash = '') => `${DEVICE_KEY}${deviceHash}:${emailHash}`

/** Lo apuntado para un correo desde cualquier dispositivo: se va con la cuenta (account-data.ts). */
export const signUpNotesOf = (emailHash: string) =>
  and(
    sql`starts_with(${memberRateLimit.key}, ${DEVICE_KEY})`,
    sql`split_part(${memberRateLimit.key}, ':', 3) = ${emailHash}`,
  )

/**
 * Apunta un registro que respondió bien sin crear cuenta. Uno por correo, aunque se repita, y
 * ninguno si ese correo ya se registró desde este mismo dispositivo: ya cuenta en `member_device`.
 */
async function noteSignUp(
  db: Drizzle,
  { hash, emailHash, email }: NonNullable<SignUpAttempt['device']>,
  now = Date.now(),
) {
  const [own] = await db
    .select({ id: memberDevice.memberId })
    .from(memberDevice)
    .innerJoin(member, eq(member.id, memberDevice.memberId))
    .where(and(createdFrom(hash, now), eq(member.email, email)))
  if (own) return
  // `last_request` es el fin del plazo, como en los demás contadores del registro.
  const lastRequest = now + DEVICE_WINDOW_DAYS * DAY_MS
  await db
    .insert(memberRateLimit)
    .values({ id: randomUUID(), key: deviceKey(hash, emailHash), count: 1, lastRequest })
    .onConflictDoUpdate({
      target: memberRateLimit.key,
      set: { lastRequest },
      setWhere: lte(memberRateLimit.lastRequest, now),
    })
}

export interface DeviceVisit {
  memberId: string
  deviceHash: string
  ipHash: string | null
  signedUp: boolean
}

/** Una fila por miembro y dispositivo: la vuelta actualiza la IP y `last_seen_at`. */
export async function recordDevice(db: Drizzle, visit: DeviceVisit, now = Date.now()) {
  const at = new Date(now)
  await db
    .insert(memberDevice)
    .values({ ...visit, createdAt: at, lastSeenAt: at })
    .onConflictDoUpdate({
      target: [memberDevice.memberId, memberDevice.deviceHash],
      set: {
        lastSeenAt: at,
        ipHash: sql`coalesce(excluded.ip_hash, ${memberDevice.ipHash})`,
        signedUp: sql`${memberDevice.signedUp} or excluded.signed_up`,
      },
    })
}

const errorName = (error: unknown) => (error instanceof Error ? error.name : 'Error')

/**
 * Lo que auth.ts engancha a Better Auth. `full` dice si un dispositivo ya llegó al límite; si
 * la base falla, deja pasar (el registro sigue con Turnstile y el límite por IP). Al registro con
 * correo le cuentan todos los suyos; a Google y Discord, solo las cuentas creadas.
 */
export function memberDevices(db: Drizzle, env: Env, attempts: SignUpAttempts) {
  const limit = signUpsPerDevice(env)

  async function full(secret: string, id: string, withEmail = false): Promise<boolean> {
    try {
      const hash = deviceHmac(secret, 'device', id)
      const others = withEmail ? await otherSignUps(db, hash) : 0
      return others + (await deviceSignUps(db, hash)) >= limit
    } catch (error) {
      console.error(`No se pudo leer el límite del dispositivo (${errorName(error)})`)
      return false
    }
  }

  /** Con la cuenta creada ya cuenta su fila de `member_device`: sobra lo apuntado antes. */
  const dropNote = (deviceHash: string, emailHash: string) =>
    db.delete(memberRateLimit).where(eq(memberRateLimit.key, deviceKey(deviceHash, emailHash)))

  /** `newEmail`: el correo de la cuenta que se acaba de crear; sin él, es una entrada. */
  async function record(memberId: string, ctx: GenericEndpointContext | null, newEmail?: string) {
    if (!ctx) return
    const id = deviceIdFor(ctx)
    if (!id) return
    const secret = ctx.context.secret
    const ip = header(ctx, 'cf-connecting-ip')
    const deviceHash = deviceHmac(secret, 'device', id)
    try {
      await recordDevice(db, {
        memberId,
        deviceHash,
        ipHash: ip ? deviceHmac(secret, 'ip', ip) : null,
        signedUp: newEmail !== undefined,
      })
      // El registro con correo aún puede deshacerse: lo suyo lo cierra `settle`.
      if (newEmail === undefined || ctx.path === '/sign-up/email') return
      await dropNote(deviceHash, deviceHmac(secret, 'email', newEmail.toLowerCase()))
    } catch (error) {
      // Guardar el dispositivo nunca tumba un registro ni una entrada.
      console.error(`No se pudo guardar el dispositivo (${errorName(error)})`)
    }
  }

  /**
   * El límite del registro con correo, después de los términos y el nombre y antes que la beta:
   * un correo de la lista y uno de fuera reciben el mismo 403. Y la cookie: la recibe quien
   * empieza un OAuth (el callback ya la trae), todo registro con correo y quien estrenó un id en
   * esta petición. El registro con correo la recibe siempre, se cree o no la cuenta: si solo la
   * recibiera el alta real, su ausencia diría que el correo ya existe o no está en la beta. Por
   * eso va en el `before`: la respuesta inventada de la beta corta la petición antes de los
   * `after`, pero conserva las cabeceras que ya pusieron los `before` anteriores.
   */
  const giveCookie = (ctx: GenericEndpointContext, id: string) =>
    ctx.setCookie(DEVICE_COOKIE, id, {
      httpOnly: true,
      sameSite: 'lax',
      // Igual que la cookie de sesión: Secure con un origen https.
      secure: ctx.context.authCookies.sessionToken.attributes.secure ?? false,
      path: '/',
      maxAge: DEVICE_MAX_AGE_SECONDS,
    })

  const plugin: BetterAuthPlugin = {
    id: 'member-devices',
    hooks: {
      before: [
        {
          matcher: (context) => context.path === '/sign-up/email',
          handler: createAuthMiddleware(async (ctx) => {
            const { secret } = ctx.context
            const known = deviceIdFrom(header(ctx, 'cookie'))
            if (known && (await full(secret, known, true))) {
              throw APIError.from('FORBIDDEN', DEVICE_SIGN_UP_LIMIT)
            }
            const id = known ?? deviceIdFor(ctx)
            if (!id) return
            if (!known) giveCookie(ctx, id)
            const attempt = attempts.current()
            const given = (ctx.body as { email?: unknown } | undefined)?.email
            if (!attempt || typeof given !== 'string') return
            const email = given.toLowerCase()
            attempt.device = {
              hash: deviceHmac(secret, 'device', id),
              emailHash: deviceHmac(secret, 'email', email),
              email,
            }
          }),
        },
      ],
      after: [
        {
          matcher: () => true,
          handler: createAuthMiddleware(async (ctx) => {
            // El registro con correo ya la recibió en el `before`.
            if (ctx.path === '/sign-up/email') return
            const key = keyOf(ctx)
            if (ctx.path === '/sign-in/social') deviceIdFor(ctx)
            const fresh = key ? assigned.get(key) : undefined
            if (!fresh || deviceIdFrom(header(ctx, 'cookie'))) return
            giveCookie(ctx, fresh)
          }),
        },
      ],
    },
  }

  /** Un registro cuenta para el dispositivo cree o no la cuenta; si dio error, no. */
  const settle: SettleAttempt = async ({ device, accountCreated }, accepted) => {
    if (!device || !accepted) return
    try {
      if (accountCreated) await dropNote(device.hash, device.emailHash)
      else await noteSignUp(db, device)
    } catch (error) {
      // Contar el dispositivo nunca tumba un registro.
      console.error(`No se pudo contar el registro del dispositivo (${errorName(error)})`)
    }
  }

  return {
    plugin,
    settle,
    /**
     * El alta por Google o Discord desde un navegador lleno no crea al miembro. Lanza: el
     * callback de Better Auth convierte el código en `?error=DEVICE_SIGN_UP_LIMIT` de la URL de
     * error del botón (/entrar, que lo dice con sus palabras).
     */
    async checkUserCreate(ctx: GenericEndpointContext | null): Promise<void> {
      if (!ctx?.path.startsWith('/callback/')) return
      const id = deviceIdFrom(header(ctx, 'cookie'))
      if (id && (await full(ctx.context.secret, id))) {
        throw APIError.from('FORBIDDEN', DEVICE_SIGN_UP_LIMIT)
      }
    },
    afterUserCreate: (user: { id: string; email: string }, ctx: GenericEndpointContext | null) =>
      record(user.id, ctx, user.email),
    afterSessionCreate: (session: { userId: string }, ctx: GenericEndpointContext | null) =>
      record(session.userId, ctx),
  }
}
