// Los dispositivos de los miembros: con cuántas cuentas se registra un mismo navegador. La
// cookie `ta-device` (un id al azar, HttpOnly, solo de este sitio) marca el navegador; cada
// registro y cada sesión dejan en `member_device` un HMAC de ese id y otro de la IP, con el
// secreto de Better Auth, nunca los valores. Sin huella del navegador: borrar las cookies o una
// ventana privada se lo salta, y no se pretende más. Es un freno para quien abre cuentas de más
// para tener más personajes, y el panel ve el resto (/admin/dispositivos).
import { createHmac, randomBytes, randomUUID } from 'node:crypto'

import { and, eq, gt, lte, sql } from '@payloadcms/db-postgres/drizzle'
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
/** Lo que dura como mucho el sitio de un registro en marcha; al terminar se quita antes. */
const HOLD_MS = 10 * 60 * 1000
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

const createdFrom = (deviceHash: string, now: number) =>
  and(
    eq(memberDevice.deviceHash, deviceHash),
    eq(memberDevice.signedUp, true),
    gt(memberDevice.createdAt, new Date(now - DEVICE_WINDOW_DAYS * DAY_MS)),
  )

type DeviceEmail = NonNullable<SignUpAttempt['device']>

const emailHmac = (secret: string, email: string) =>
  deviceHmac(secret, 'email', email.toLowerCase())

/**
 * Los correos que cuentan para el límite de un dispositivo, uno por registro: el de cada cuenta
 * creada en las últimas 30 jornadas y los apuntados en `member_rate_limit` (los registros con
 * correo que no crearon cuenta y los que están en marcha). El mismo correo cuenta una sola vez.
 * `running`, los de los registros en marcha.
 */
async function signUpEmails(
  db: Pick<Drizzle, 'select'>,
  secret: string,
  deviceHash: string,
  now: number,
): Promise<{ emails: Set<string>; running: Set<string> }> {
  // Primero lo apuntado y después las cuentas: un registro que termina entre las dos lecturas guarda
  // su cuenta antes de soltar el sitio, así que siempre sale en una.
  const noted = await db
    .select({ key: memberRateLimit.key })
    .from(memberRateLimit)
    .where(
      and(
        sql`starts_with(${memberRateLimit.key}, ${deviceKey(deviceHash)})`,
        gt(memberRateLimit.lastRequest, now),
      ),
    )
  const created = await db
    .select({ email: member.email })
    .from(memberDevice)
    .innerJoin(member, eq(member.id, memberDevice.memberId))
    .where(createdFrom(deviceHash, now))
  // La clave de un sitio en marcha lleva una parte más que la de un registro apuntado.
  const parts = noted.map(({ key }) => key.split(':'))
  return {
    emails: new Set([
      ...created.map(({ email }) => emailHmac(secret, email)),
      ...parts.map((part) => part[2]!),
    ]),
    running: new Set(parts.filter((part) => part.length > 3).map((part) => part[2]!)),
  }
}

/**
 * Toma sitio para un registro: comprueba el límite y apunta el correo en una transacción con un
 * cerrojo por dispositivo. Los registros a la vez se ponen en fila y cada uno cuenta ya a los
 * anteriores; el mismo correo enviado dos veces comparte sitio. Devuelve la clave del sitio, o
 * `null` si el dispositivo está lleno.
 */
async function holdPlace(
  db: Drizzle,
  secret: string,
  { hash, emailHash }: DeviceEmail,
  limit: number,
  now = Date.now(),
): Promise<string | null> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${deviceKey(hash)}))`)
    const { emails, running } = await signUpEmails(tx, secret, hash, now)
    if (emails.size >= limit && !running.has(emailHash)) return null
    // Una por petición: si uno de los dos envíos falla, el sitio sigue siendo del otro.
    const key = `${deviceKey(hash, emailHash)}:${randomUUID()}`
    await tx
      .insert(memberRateLimit)
      .values({ id: randomUUID(), key, count: 1, lastRequest: now + HOLD_MS })
    return key
  })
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
async function noteSignUp(db: Drizzle, { hash, emailHash, email }: DeviceEmail, now = Date.now()) {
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
 * Lo que auth.ts engancha a Better Auth. El límite es el mismo para el registro con correo,
 * Google y Discord: cada uno toma sitio al empezar (`takePlace`) y lo cierra al terminar
 * (`settle`).
 */
export function memberDevices(db: Drizzle, env: Env, attempts: SignUpAttempts) {
  const limit = signUpsPerDevice(env)

  const deviceEmail = (secret: string, id: string, email: string): DeviceEmail => ({
    hash: deviceHmac(secret, 'device', id),
    emailHash: emailHmac(secret, email),
    email: email.toLowerCase(),
  })

  /**
   * Lanza el rechazo si el dispositivo ya llegó al límite. Si la base falla, deja pasar: el
   * registro sigue con Turnstile y el límite por IP.
   */
  async function takePlace(secret: string, device: DeviceEmail): Promise<DeviceEmail> {
    let hold: string | null
    try {
      hold = await holdPlace(db, secret, device, limit)
    } catch (error) {
      console.error(`No se pudo leer el límite del dispositivo (${errorName(error)})`)
      return device
    }
    if (!hold) throw APIError.from('FORBIDDEN', DEVICE_SIGN_UP_LIMIT)
    return { ...device, hold }
  }

  /** Con la cuenta creada ya cuenta su fila de `member_device`: sobra lo apuntado antes. */
  const dropNote = (deviceHash: string, emailHash: string) =>
    db.delete(memberRateLimit).where(eq(memberRateLimit.key, deviceKey(deviceHash, emailHash)))

  /** `signedUp`: la cuenta se acaba de crear; si no, es una entrada. */
  async function record(memberId: string, ctx: GenericEndpointContext | null, signedUp: boolean) {
    if (!ctx) return
    const id = deviceIdFor(ctx)
    if (!id) return
    const secret = ctx.context.secret
    const ip = header(ctx, 'cf-connecting-ip')
    try {
      await recordDevice(db, {
        memberId,
        deviceHash: deviceHmac(secret, 'device', id),
        ipHash: ip ? deviceHmac(secret, 'ip', ip) : null,
        signedUp,
      })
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
            const id = known ?? deviceIdFor(ctx)
            if (!id) return
            if (!known) giveCookie(ctx, id)
            const attempt = attempts.current()
            const given = (ctx.body as { email?: unknown } | undefined)?.email
            if (!attempt || typeof given !== 'string') return
            const device = deviceEmail(secret, id, given)
            // Un navegador que estrena id no ha registrado a nadie.
            attempt.device = known ? await takePlace(secret, device) : device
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

  /**
   * Un registro con correo cuenta para el dispositivo cree o no la cuenta; si dio error, no. Con
   * Google y Discord solo cuenta la cuenta creada: su callback siempre redirige, nunca es un 200.
   * El sitio tomado se quita al final, con lo que lo sustituye ya guardado.
   */
  const settle: SettleAttempt = async ({ device, accountCreated }, accepted) => {
    if (!device) return
    try {
      if (accountCreated) await dropNote(device.hash, device.emailHash)
      else if (accepted) await noteSignUp(db, device)
      if (device.hold) await db.delete(memberRateLimit).where(eq(memberRateLimit.key, device.hold))
    } catch (error) {
      // Contar el dispositivo nunca tumba un registro. Un sitio sin quitar caduca solo.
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
    async checkUserCreate(
      user: { email?: string | null },
      ctx: GenericEndpointContext | null,
    ): Promise<void> {
      if (!ctx?.path.startsWith('/callback/')) return
      const id = deviceIdFrom(header(ctx, 'cookie'))
      const attempt = attempts.current()
      if (!id || !attempt) return
      const { secret } = ctx.context
      attempt.device = await takePlace(secret, deviceEmail(secret, id, user.email ?? ''))
    },
    afterUserCreate: (user: { id: string }, ctx: GenericEndpointContext | null) =>
      record(user.id, ctx, true),
    afterSessionCreate: (session: { userId: string }, ctx: GenericEndpointContext | null) =>
      record(session.userId, ctx, false),
    /**
     * La sesión se renueva con el uso, como mucho una vez al día: el navegador se vio hoy. Así la
     * última visita queda aquí cuando la sesión caduque y se borre (session-cleanup.ts). Solo toca
     * una fila que ya existe: quien solo lee una página no estrena un dispositivo.
     */
    async afterSessionRefresh(
      session: { userId: string } | null,
      ctx: GenericEndpointContext | null,
    ): Promise<void> {
      const id = ctx && deviceIdFrom(header(ctx, 'cookie'))
      if (!session || !id) return
      try {
        await db
          .update(memberDevice)
          .set({ lastSeenAt: new Date() })
          .where(
            and(
              eq(memberDevice.memberId, session.userId),
              eq(memberDevice.deviceHash, deviceHmac(ctx.context.secret, 'device', id)),
            ),
          )
      } catch (error) {
        console.error(`No se pudo guardar la visita del dispositivo (${errorName(error)})`)
      }
    },
  }
}
