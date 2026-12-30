// Better Auth para las cuentas de miembros, sobre la instancia de Drizzle de Payload (un solo
// pool de Postgres) y las tablas de ./schema.ts. Solo lo importan rutas dinámicas: una página
// ISR nunca lee la sesión (AGENTS.md, Members and progress; docs/legacy/security.md).
import { createHmac } from 'node:crypto'

import { eq } from '@payloadcms/db-postgres/drizzle'
import { captureException } from '@sentry/nextjs'
import {
  betterAuth,
  type BetterAuthOptions,
  type BetterAuthPlugin,
  type GenericEndpointContext,
} from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { APIError, createAuthMiddleware } from 'better-auth/api'
import { captcha, haveIBeenPwned, lastLoginMethod } from 'better-auth/plugins'
import { getPayload } from 'payload'

import config from '@payload-config'

import { endSession } from '@/lib/live/hub'
import { claimSupport, sweepSupport } from '@/lib/support/payments'
import { hasVisibleText } from '@/lib/text/visible'

import { memberBeta, allowSessionCreate } from './beta'
import {
  betaAllowsWith,
  betaTestersFromDb,
  NO_PANEL_TESTERS,
  type BetaTesters,
} from './beta-testers'
import { isBlocked, MEMBER_BLOCKED, memberBlocks } from './blocks'
import { withoutValues } from './db-error'
import { memberDevices } from './devices'
import { sendMemberEmail, type MemberEmail } from './email'
import { membersMode } from './flags'
import { sealStoredTokens, withSealedIdToken, type TokenKey } from './oauth-tokens'
import { member, memberTables } from './schema'
import { freeSessionLimit, trimFreeSessions } from './session-limit'
import { memberSignUpAtomic, signUpAttempts } from './sign-up-attempt'
import { memberSignUpCap } from './sign-up-cap'
import { giveSignUpGift } from './sign-up-gift'
import {
  memberAccountLinking,
  memberSocialProviders,
  allowAccountCreate,
  allowUserCreate,
} from './social'
import { sweeper } from './sweeper'

type Env = Record<string, string | undefined>
type Drizzle = Awaited<ReturnType<typeof getPayload>>['db']['drizzle']

/** El nombre de la cookie de sesión; con https sale como `__Secure-ta-session`. */
export const MEMBER_SESSION_COOKIE = 'ta-session'
const MEMBER_COOKIE_PREFIX = 'ta-'
/**
 * Con qué se entró la última vez (`email`, `google` o `discord`), para la etiqueta «Último
 * usado» de /entrar. La lee el servidor al dibujar la página; Better Auth la deja sin HttpOnly.
 */
export const LAST_METHOD_COOKIE = `${MEMBER_COOKIE_PREFIX}last-method`
const LAST_METHOD_MAX_AGE_SECONDS = 365 * 24 * 60 * 60
/** 30 días; cada día de uso la sesión se alarga otros 30. */
export const SESSION_EXPIRES_IN_SECONDS = 30 * 24 * 60 * 60
const SESSION_UPDATE_AGE_SECONDS = 24 * 60 * 60
/** Cuánto se fía de la cookie sin mirar la base: una sesión cerrada dura como mucho esto. */
export const SESSION_COOKIE_CACHE_SECONDS = 5 * 60

/** El nombre del perfil provisional que se crea si el miembro guarda progreso sin personaje. */
export const DEFAULT_PROFILE_NAME = 'Principal'

const MIN_SECRET_LENGTH = 32
const MIN_PASSWORD_LENGTH = 10

// Límites de uso (docs/legacy/security.md, «Credential stuffing»): ventana en segundos.
const SIGN_IN_LIMIT = { window: 60, max: 5 } as const
const SIGN_UP_LIMIT = { window: 10 * 60, max: 3 } as const
/**
 * Por correo, en las rutas que mandan un correo a quien escriba la dirección: los aplica
 * `perEmailLimit`, porque Better Auth no sabe. Sin esto un atacante llena el buzón de una
 * víctima y gasta la cuota de envío (docs/legacy/security.md, «Sign-up spam»).
 */
export const PER_EMAIL_LIMITS = {
  '/request-password-reset': { prefix: 'reset-email', window: 60 * 60, max: 3 },
  '/send-verification-email': { prefix: 'verify-email', window: 60 * 60, max: 3 },
} as const
/** Por IP, más ancho: solo frena a quien prueba muchos correos desde un sitio. */
const EMAIL_IP_LIMIT = { window: 60 * 60, max: 10 } as const

// Lo que Better Auth deja para después de responder (sobre todo, enviar correos). Esperarlo
// haría que la respuesta tardara más con un correo que existe: el tiempo delataría la cuenta.
// También va aquí la limpieza de las importaciones y las sesiones vencidas (progress-http.ts), y
// cifrar las claves de Google y Discord guardadas en claro.
const backgroundTasks = new Set<Promise<unknown>>()

/** No espera a la tarea; si falla, lo apunta en Sentry. */
export function runAfterResponse(task: Promise<unknown>): void {
  const tracked: Promise<unknown> = task
    .catch((error: unknown) => {
      captureException(error)
    })
    .finally(() => backgroundTasks.delete(tracked))
  backgroundTasks.add(tracked)
}

/** Espera a que terminen las tareas de después de responder. Para pruebas. */
export async function settleMemberBackgroundTasks(): Promise<void> {
  while (backgroundTasks.size > 0) await Promise.all(backgroundTasks)
}

function secretFrom(env: Env): string | undefined {
  const secret = env.BETTER_AUTH_SECRET?.trim() || undefined
  if (env.NODE_ENV === 'production' && (!secret || secret.length < MIN_SECRET_LENGTH)) {
    throw new Error(
      `BETTER_AUTH_SECRET falta o tiene menos de ${MIN_SECRET_LENGTH} caracteres (openssl rand -hex 32)`,
    )
  }
  return secret
}

/**
 * Si el enlace de verificación que Better Auth manda es el del correo NUEVO de un cambio de
 * correo. Sale por dos caminos: directo desde `/change-email` (cuenta sin el correo verificado)
 * y desde `/verify-email`, cuando el correo de ahora ya abrió su aviso
 * (`sendChangeEmailConfirmation`); solo el token, que firma Better Auth, dice cuál es.
 */
function isChangeEmail(request: Request | undefined, token: string): boolean {
  if (request && new URL(request.url).pathname.endsWith('/change-email')) return true
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString())
    return payload?.requestType === 'change-email-verification'
  } catch {
    return false
  }
}

/**
 * Ningún correo sale a una dirección fuera de la lista de la beta (flags.ts). Better Auth ya
 * respondió cuando esto corre (`backgroundTasks`), así que callar aquí no cambia ni la
 * respuesta ni el tiempo: da igual que la cuenta exista o no.
 */
async function sendToAllowed(env: Env, testers: BetaTesters, message: MemberEmail): Promise<void> {
  if (!(await betaAllowsWith(env, message.to, testers))) return
  await sendMemberEmail(message)
}

/** El rechazo de un registro sin la casilla de términos; `auth-strings.ts` traduce el código. */
const TERMS_NOT_ACCEPTED = {
  code: 'TERMS_NOT_ACCEPTED',
  message: 'Terms and privacy policy must be accepted',
}

/**
 * La casilla «acepto los términos y la política de privacidad» del registro, en el servidor:
 * el `required` del HTML no frena a quien llama a la API. Solo vale `acceptTerms === true`
 * (un booleano de JSON, no el texto «on» de una casilla). Va antes que la beta, así que un
 * correo fuera de la lista y uno de la lista reciben el mismo 400, y antes que cualquier
 * cosa que cree algo.
 */
function memberTerms(): BetterAuthPlugin {
  return {
    id: 'member-terms',
    hooks: {
      before: [
        {
          matcher: (context) => context.path === '/sign-up/email',
          handler: createAuthMiddleware(async (ctx) => {
            const body = (ctx.body ?? {}) as Record<string, unknown>
            if (body.acceptTerms !== true) throw APIError.from('BAD_REQUEST', TERMS_NOT_ACCEPTED)
          }),
        },
      ],
    },
  }
}

/** El rechazo de un nombre que no vale; `auth-strings.ts` traduce el código. */
const INVALID_NAME = { code: 'INVALID_NAME', message: 'Invalid name' }
const NAME_MAX_LENGTH = 40
// Controles (U+0000-001F, U+007F-009F) y los de dirección de texto (U+202A-202E, U+2066-2069),
// que pintan un nombre al revés o se salen de su sitio. Los demás de formato (\p{Cf}) valen
// dentro de un nombre (el joiner de un emoji compuesto): solo se rechaza el nombre hecho de ellos.
const NAME_FORBIDDEN = /[\p{Cc}\u202A-\u202E\u2066-\u2069]/u

/** Si un nombre sirve: con letras a la vista, hasta 40 caracteres y sin controles. */
function validName(name: string): boolean {
  const trimmed = name.trim()
  if (!hasVisibleText(trimmed)) return false
  if ([...trimmed].length > NAME_MAX_LENGTH) return false
  return !NAME_FORBIDDEN.test(trimmed)
}

/**
 * El nombre, en el servidor: el límite de 40 caracteres del formulario no frena a quien llama
 * a la API. Vale en el registro y en `/update-user` (solo si el cuerpo trae `name`; otro tipo
 * lo rechaza Better Auth). Va antes que la beta, para que un correo de fuera y uno de la lista
 * reciban el mismo 400.
 */
function memberName(): BetterAuthPlugin {
  return {
    id: 'member-name',
    hooks: {
      before: [
        {
          matcher: (context) =>
            context.path === '/sign-up/email' || context.path === '/update-user',
          handler: createAuthMiddleware(async (ctx) => {
            const { name } = (ctx.body ?? {}) as { name?: unknown }
            if (typeof name === 'string' && !validName(name)) {
              throw APIError.from('BAD_REQUEST', INVALID_NAME)
            }
          }),
        },
      ],
    },
  }
}

/**
 * Las opciones que no dependen de la base.
 *
 * `testers` es la lista de la beta del panel (beta-testers.ts); sin ella, solo cuenta la del
 * entorno. Las rutas que solo leen `baseURL` o `secret` no la necesitan.
 */
export function memberAuthOptions(env: Env, testers: BetaTesters = NO_PANEL_TESTERS) {
  return {
    secret: secretFrom(env),
    baseURL: env.BETTER_AUTH_URL?.trim() || env.NEXT_PUBLIC_SITE_URL?.trim() || undefined,
    basePath: '/api/auth',
    user: {
      modelName: 'member',
      // Con el correo verificado, el cambio pide dos enlaces: el primero va al correo de AHORA
      // (`sendChangeEmailConfirmation`) y, solo al abrirlo, sale el del correo nuevo. Sin esto,
      // quien tuviera la sesión (un script en nuestro origen, un equipo prestado) movería la
      // cuenta a un correo suyo y la tomaría con un reinicio de contraseña. Una cuenta sin el
      // correo verificado no puede entrar, así que su enlace va directo al nuevo. Sin
      // `updateEmailWithoutVerification` nunca cambia el correo sin verificar.
      changeEmail: {
        enabled: true,
        sendChangeEmailConfirmation: async ({
          user,
          newEmail,
          url,
        }: {
          user: { email: string }
          newEmail: string
          url: string
        }) => {
          await sendToAllowed(env, testers, {
            to: user.email,
            kind: 'change-email-confirm',
            url,
            newEmail,
          })
        },
      },
    },
    socialProviders: memberSocialProviders(env),
    // Adónde va un callback de Google o Discord cuyo `state` ya no existe (caducó o se abrió dos
    // veces): con él se pierde la `errorCallbackURL` del botón. Sin esto, Better Auth manda a la
    // portada con `?error=`, que allí no dice nada; /entrar sí avisa (`noticeOf`).
    onAPIError: { errorURL: '/entrar' },
    emailAndPassword: {
      enabled: true,
      // Sin correo verificado no hay sesión, y registrarse tampoco abre una.
      requireEmailVerification: true,
      autoSignIn: false,
      minPasswordLength: MIN_PASSWORD_LENGTH,
      // Restablecer la clave cierra todas las sesiones: quien la robó deja de entrar.
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        await sendToAllowed(env, testers, { to: user.email, kind: 'reset', url })
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      // Quien acierta la clave de una cuenta sin verificar recibe un enlace nuevo.
      sendOnSignIn: true,
      // El enlace del correo abre la sesión de quien lo abre (DESIGN.md, «Revisa tu correo»:
      // «A confirmed link lands on the site already signed in»). Registrarse sigue sin abrir
      // ninguna (`autoSignIn: false`): la sesión nace con el correo ya demostrado.
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url, token }, request) => {
        await sendToAllowed(env, testers, {
          to: user.email,
          kind: isChangeEmail(request, token) ? 'change-email' : 'verification',
          url,
        })
      },
    },
    session: {
      modelName: 'member_session',
      expiresIn: SESSION_EXPIRES_IN_SECONDS,
      updateAge: SESSION_UPDATE_AGE_SECONDS,
      cookieCache: { enabled: true, maxAge: SESSION_COOKIE_CACHE_SECONDS },
    },
    account: {
      modelName: 'member_account',
      accountLinking: memberAccountLinking,
      // La clave de acceso y la de renovación de Google y Discord; el resto, oauth-tokens.ts.
      encryptOAuthTokens: true,
    },
    // El sitio no usa esas claves: ninguna ruta las devuelve descifradas.
    disabledPaths: ['/get-access-token', '/refresh-token', '/account-info'],
    verification: { modelName: 'member_verification' },
    // En la base y encendidos en todos los entornos (Better Auth los apaga fuera de
    // producción). La clave de cada contador es IP + ruta; el límite por correo del reinicio
    // y del reenvío de la verificación está en `perEmailLimit`.
    rateLimit: {
      enabled: true,
      storage: 'database',
      modelName: 'member_rate_limit',
      customRules: {
        '/sign-in/email': SIGN_IN_LIMIT,
        '/sign-up/email': SIGN_UP_LIMIT,
        '/request-password-reset': EMAIL_IP_LIMIT,
        '/send-verification-email': EMAIL_IP_LIMIT,
        // Cada petición manda un correo (al buzón de ahora, o al nuevo si no está verificado).
        '/change-email': EMAIL_IP_LIMIT,
      },
    },
    advanced: {
      // Sin `domain`: la cookie es solo de este host. HttpOnly y SameSite=Lax son los valores
      // de Better Auth; Secure (y el prefijo __Secure-) llegan solos con un origen https.
      // Las auxiliares de Better Auth también viven en la familia `ta-`.
      cookies: {
        session_token: { name: MEMBER_SESSION_COOKIE },
        session_data: { name: `${MEMBER_COOKIE_PREFIX}session-data` },
        dont_remember: { name: `${MEMBER_COOKIE_PREFIX}dont-remember` },
      },
      // Cloudflare pone cf-connecting-ip con la IP del visitante y pisa la que mande el
      // cliente. x-forwarded-for, la de Better Auth por defecto, trae varias direcciones
      // detrás de Cloudflare y Railway, y Better Auth la descartaría.
      ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] },
      // Better Auth apaga la comprobación de Origin y CSRF cuando NODE_ENV=test; aquí va
      // encendida siempre, para que las pruebas vean lo mismo que producción.
      disableOriginCheck: false,
      disableCSRFCheck: false,
      backgroundTasks: { handler: runAfterResponse },
    },
  } satisfies BetterAuthOptions
}

/**
 * Límite por correo de las rutas de `PER_EMAIL_LIMITS` (pedir un reinicio, reenviar la
 * verificación). El límite de Better Auth cuenta por IP y ruta y no ve el cuerpo, así que se
 * hace aquí, en la misma tabla. Cuenta igual si el correo existe o no, y guarda un HMAC del
 * correo, no el correo.
 */
function perEmailLimit(): BetterAuthPlugin {
  return {
    id: 'member-email-limit',
    onRequest: async (request, ctx) => {
      if (request.method !== 'POST') return
      const basePath = (ctx.options.basePath ?? '/api/auth').replace(/\/$/, '')
      const path = new URL(request.url).pathname.replace(/\/$/, '')
      if (!path.startsWith(`${basePath}/`)) return
      const route = path.slice(basePath.length)
      if (!Object.hasOwn(PER_EMAIL_LIMITS, route)) return
      const rule = PER_EMAIL_LIMITS[route as keyof typeof PER_EMAIL_LIMITS]

      const body: unknown = await request
        .clone()
        .json()
        .catch(() => undefined)
      const email =
        typeof (body as { email?: unknown } | undefined)?.email === 'string'
          ? (body as { email: string }).email.trim().toLowerCase()
          : ''
      // Sin correo la petición no llega a nada: Better Auth contesta el 400 de siempre.
      if (!email) return

      const key = `${rule.prefix}:${createHmac('sha256', ctx.secret).update(email).digest('hex')}`
      const retryAfter = await consumeLimit(ctx.adapter, key, rule)
      if (retryAfter === null) return
      return {
        response: Response.json(
          { message: 'Too many requests. Please try again later.' },
          { status: 429, headers: { 'X-Retry-After': String(retryAfter) } },
        ),
      }
    },
  }
}

type Adapter = Parameters<NonNullable<BetterAuthPlugin['onRequest']>>[1]['adapter']

/** Cuenta una petición en `member_rate_limit`; devuelve los segundos de espera si se pasó. */
async function consumeLimit(
  db: Adapter,
  key: string,
  rule: { window: number; max: number },
): Promise<number | null> {
  const model = 'rateLimit'
  const windowMs = rule.window * 1000
  const read = async () => {
    const row = (
      await db.findMany<{ count: number; lastRequest: number | string }>({
        model,
        where: [{ field: 'key', value: key }],
      })
    )[0]
    return row ? { ...row, lastRequest: Number(row.lastRequest) } : undefined
  }

  for (;;) {
    const now = Date.now()
    const row = await read()
    if (!row) {
      try {
        await db.create({ model, data: { key, count: 1, lastRequest: now } })
        return null
      } catch (error) {
        // Otra petición creó la fila a la vez: se cuenta contra la suya.
        if (!(await read())) throw error
        continue
      }
    }
    if (now - row.lastRequest >= windowMs) {
      const reset = await db.incrementOne({
        model,
        where: [
          { field: 'key', value: key },
          { field: 'lastRequest', operator: 'lte', value: row.lastRequest },
        ],
        increment: {},
        set: { count: 1, lastRequest: now },
      })
      if (reset) return null
      continue
    }
    const counted = await db.incrementOne({
      model,
      where: [
        { field: 'key', value: key },
        { field: 'lastRequest', operator: 'gt', value: now - windowMs },
        { field: 'count', operator: 'lt', value: rule.max },
      ],
      increment: { count: 1 },
      set: { lastRequest: now },
    })
    if (counted) return null
    const fresh = await read()
    if (!fresh || now - fresh.lastRequest >= windowMs) continue
    return Math.ceil((fresh.lastRequest + windowMs - now) / 1000)
  }
}

/**
 * Los plugins de la app: claves filtradas (solo viajan 5 caracteres del hash), Turnstile en
 * el registro, la petición de reinicio y el reenvío de la verificación, y los límites por correo. Turnstile va
 * antes que el límite: quien no resuelve el desafío no gasta los intentos de otro correo.
 */
export function memberAuthPlugins(
  env: Env,
  testers: BetaTesters = NO_PANEL_TESTERS,
  // Los frenos del registro que leen la base: el tope diario (sign-up-cap.ts) y el límite por
  // dispositivo (devices.ts). `createMemberAuth` los pasa; van antes que la beta.
  guards: BetterAuthPlugin[] = [],
): BetterAuthPlugin[] {
  const turnstileSecret = env.TURNSTILE_SECRET_KEY?.trim() || undefined
  if (!turnstileSecret && env.NODE_ENV === 'production') {
    throw new Error('TURNSTILE_SECRET_KEY falta (Cloudflare Turnstile, widget del sitio)')
  }
  return [
    memberTerms(),
    memberName(),
    ...guards,
    // La beta primero, y solo en la entrada: el registro de un correo fuera de la lista lo
    // responde un `hooks.before`, después de Turnstile, para que pase por el mismo desafío que
    // uno de la lista.
    memberBeta(env, testers),
    memberBlocks(),
    haveIBeenPwned(),
    // Sin secreto (solo fuera de producción) no hay Turnstile: el registro de desarrollo
    // no necesita una clave de Cloudflare.
    ...(turnstileSecret
      ? [
          captcha({
            provider: 'cloudflare-turnstile',
            secretKey: turnstileSecret,
            endpoints: ['/sign-up/email', '/request-password-reset', '/send-verification-email'],
          }),
        ]
      : []),
    perEmailLimit(),
    // Al final: solo mira si la respuesta abre una sesión. El enlace del correo
    // (`/verify-email`) también la abre y cuenta como correo; lo demás lo resuelve Better Auth
    // (`/sign-in/email`, `/callback/<proveedor>`). Sin columna en la base.
    lastLoginMethod({
      cookieName: LAST_METHOD_COOKIE,
      maxAge: LAST_METHOD_MAX_AGE_SECONDS,
      customResolveMethod: (ctx) => (ctx.path === '/verify-email' ? 'email' : null),
    }),
  ]
}

/**
 * Los hooks de base de Better Auth. El alta no crea perfil: el miembro crea su personaje en
 * /cuenta/bienvenida (`ensureDefaultProfile` cubre al que guarda progreso antes).
 */
function memberDatabaseHooks(
  db: Drizzle,
  env: Env,
  testers: BetaTesters,
  devices: ReturnType<typeof memberDevices>,
  signUpAtomic: ReturnType<typeof memberSignUpAtomic>,
  now: () => Date,
) {
  // Las claves guardadas en claro se cifran al entrar cualquiera, como mucho una vez por hora.
  const sealTokens = sweeper('oauth-tokens-seal', (base, _now, key: TokenKey) =>
    sealStoredTokens(base, key),
  )
  return {
    user: {
      create: {
        // Un callback de OAuth con el correo sin verificar no crea al miembro (social.ts).
        // Y, en la beta, un correo fuera de la lista tampoco crea miembro (OAuth incluido).
        // Ni Google o Discord desde un navegador que ya registró demasiadas cuentas (devices.ts;
        // el registro con correo lo frena antes el plugin).
        before: async (
          user: { email?: string | null; emailVerified?: boolean | null },
          context: GenericEndpointContext | null,
        ) => {
          const panel = membersMode(env) === 'beta' ? await testers() : []
          if (!allowUserCreate(user, context, env, panel)) return false
          await devices.checkUserCreate(user, context)
        },
        after: async (user: { id: string }, context: GenericEndpointContext | null) => {
          signUpAtomic.afterUserCreate(user)
          await devices.afterUserCreate(user, context)
          // Antes de la sesión: la primera visita ya es Premium. Nunca lanza (sign-up-gift.ts). Como
          // el dispositivo, solo con una petición: un miembro que crea una prueba nace gratis.
          if (context) await giveSignUpGift(db, { memberId: user.id, env, now: now() })
        },
      },
    },
    // En la beta, nadie fuera de la lista abre sesión: ni un miembro de antes de la lista ni
    // uno cuyo correo la lista dejó de tener (beta.ts).
    session: {
      create: {
        before: async (session: { userId: string }) => {
          // Una cuenta bloqueada desde el panel no abre sesión: el código llega a la pantalla
          // (con correo) o a `?error=` (Google, Discord, el enlace del correo).
          if (await isBlocked(db, session.userId)) throw APIError.from('FORBIDDEN', MEMBER_BLOCKED)
          return (await allowSessionCreate(
            session,
            env,
            async (id) => {
              const [found] = await db
                .select({ email: member.email })
                .from(member)
                .where(eq(member.id, id))
              return found?.email
            },
            testers,
          ))
            ? undefined
            : false
        },
        after: async (
          session: { id: string; userId: string },
          context: GenericEndpointContext | null,
        ) => {
          await devices.afterSessionCreate(session, context)
          // Los apoyos que esperaban a esta cuenta. Antes de recortar sesiones: puede volverse
          // Premium. Si falla, se le dan en la siguiente entrada.
          try {
            await claimSupport(db, session.userId, { env, now: now() })
          } catch (error) {
            captureException(withoutValues('No se pudieron dar los apoyos que esperaban', error), {
              tags: { operation: 'support-claim' },
            })
          }
          runAfterResponse(sweepSupport(db, now().getTime()))
          if (context) {
            runAfterResponse(sealTokens(db, now().getTime(), context.context.secretConfig))
          }
          // Una cuenta gratis conserva sus sesiones más nuevas (session-limit.ts). Si la base
          // falla, la entrada sigue: el límite se aplica en la siguiente.
          try {
            await trimFreeSessions(db, {
              memberId: session.userId,
              currentId: session.id,
              limit: freeSessionLimit(env),
              now: new Date(),
            })
          } catch (error) {
            // Con la base caída, las cuentas gratis quedan sin límite: la etiqueta deja agrupar
            // y avisar de ese estado en Sentry.
            captureException(error, { tags: { operation: 'session-limit-trim' } })
          }
        },
      },
      update: { after: devices.afterSessionRefresh },
      // Salir, cerrar otros dispositivos o cambiar la contraseña: sus avisos en vivo se cortan ya.
      delete: {
        after: async (session: { id: string }) => endSession(session.id),
      },
    },
    // El enlace automático solo con Google y su correo verificado (social.ts).
    account: {
      create: {
        before: async (
          account: { userId: string; providerId: string; idToken?: string | null },
          context: GenericEndpointContext | null,
        ) =>
          (await allowAccountCreate(account, context))
            ? withSealedIdToken(account, context?.context.secretConfig)
            : false,
        // El registro está completo (sign-up-attempt.ts).
        after: async () => signUpAtomic.afterAccountCreate(),
      },
      update: {
        before: async (
          account: { idToken?: string | null },
          context: GenericEndpointContext | null,
        ) => withSealedIdToken(account, context?.context.secretConfig),
      },
    },
  } satisfies BetterAuthOptions['databaseHooks']
}

export function createMemberAuth<Plugins extends BetterAuthPlugin[] = []>(
  db: Drizzle,
  {
    env,
    plugins,
    testers = betaTestersFromDb(db),
    now = () => new Date(),
  }: { env: Env; plugins?: Plugins; testers?: BetaTesters; now?: () => Date },
) {
  const attempts = signUpAttempts()
  const signUpAtomic = memberSignUpAtomic(db, attempts)
  const signUpCap = memberSignUpCap(db, env, attempts)
  const devices = memberDevices(db, env, attempts)
  const guards = [signUpCap.plugin, devices.plugin, signUpAtomic.plugin]
  const auth = betterAuth({
    ...memberAuthOptions(env, testers),
    database: drizzleAdapter(db, { provider: 'pg', schema: memberTables }),
    databaseHooks: memberDatabaseHooks(db, env, testers, devices, signUpAtomic, now),
    plugins: [...memberAuthPlugins(env, testers, guards), ...(plugins ?? [])] as unknown as Plugins,
  })
  auth.handler = attempts.handler(auth.handler, [
    signUpAtomic.settle,
    signUpCap.settle,
    devices.settle,
  ])
  return auth
}

type MemberAuth = ReturnType<typeof createMemberAuth<[]>>

// Una sola instancia por proceso, también entre recargas de módulos en desarrollo.
const globalForAuth = globalThis as unknown as { __taMemberAuth?: Promise<MemberAuth> }

/**
 * La instancia de la app. Perezosa: Payload (y su pool) arranca en la primera petición, no al
 * importar. Si arrancar falla, la siguiente petición lo vuelve a intentar.
 */
export function getMemberAuth(): Promise<MemberAuth> {
  const cached = globalForAuth.__taMemberAuth
  if (cached) return cached
  const created = (async () => {
    const payload = await getPayload({ config })
    return createMemberAuth<[]>(payload.db.drizzle, { env: process.env })
  })().catch((error: unknown) => {
    globalForAuth.__taMemberAuth = undefined
    throw error
  })
  globalForAuth.__taMemberAuth = created
  return created
}
