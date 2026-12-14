// Los dispositivos de los miembros: con cuántas cuentas se registra un mismo navegador. La
// cookie `ta-device` (un id al azar, HttpOnly, solo de este sitio) marca el navegador; cada
// registro y cada sesión dejan en `member_device` un HMAC de ese id y otro de la IP, con el
// secreto de Better Auth, nunca los valores. Sin huella del navegador: borrar las cookies o una
// ventana privada se lo salta, y no se pretende más. Es un freno para quien abre cuentas de más
// para tener más personajes, y el panel ve el resto (/admin/dispositivos).
import { createHmac, randomBytes } from 'node:crypto'

import { and, count, eq, gt, sql } from '@payloadcms/db-postgres/drizzle'
import type { BetterAuthPlugin, GenericEndpointContext } from 'better-auth'
import { APIError, createAuthMiddleware } from 'better-auth/api'

import { memberDevice } from './schema'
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

/** HMAC-SHA256 en base64url; `kind` separa los ids de dispositivo de las IP. */
export function deviceHmac(secret: string, kind: 'device' | 'ip', value: string): string {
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

/** Los registros de las últimas 30 jornadas desde un dispositivo. */
export async function deviceSignUps(
  db: Drizzle,
  deviceHash: string,
  now = Date.now(),
): Promise<number> {
  const [row] = await db
    .select({ total: count() })
    .from(memberDevice)
    .where(
      and(
        eq(memberDevice.deviceHash, deviceHash),
        eq(memberDevice.signedUp, true),
        gt(memberDevice.createdAt, new Date(now - DEVICE_WINDOW_DAYS * DAY_MS)),
      ),
    )
  return row?.total ?? 0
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
 * la base falla, deja pasar (el registro sigue con Turnstile y el límite por IP).
 */
export function memberDevices(db: Drizzle, env: Env) {
  const limit = signUpsPerDevice(env)

  async function full(secret: string, id: string): Promise<boolean> {
    try {
      return (await deviceSignUps(db, deviceHmac(secret, 'device', id))) >= limit
    } catch (error) {
      console.error(`No se pudo leer el límite del dispositivo (${errorName(error)})`)
      return false
    }
  }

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
            const id = deviceIdFrom(header(ctx, 'cookie'))
            if (!id) {
              const fresh = deviceIdFor(ctx)
              if (fresh) giveCookie(ctx, fresh)
              return
            }
            if (await full(ctx.context.secret, id)) {
              throw APIError.from('FORBIDDEN', DEVICE_SIGN_UP_LIMIT)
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

  return {
    plugin,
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
    afterUserCreate: (user: { id: string }, ctx: GenericEndpointContext | null) =>
      record(user.id, ctx, true),
    afterSessionCreate: (session: { userId: string }, ctx: GenericEndpointContext | null) =>
      record(session.userId, ctx, false),
  }
}
