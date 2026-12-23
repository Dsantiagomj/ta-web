// La beta cerrada del servidor (OPS-3). En modo beta (flags.ts), solo los correos de la lista
// (`MEMBERS_BETA_EMAILS` más la del panel, beta-testers.ts) se registran, entran y reciben correo. El
// rechazo es el mismo exista o no una cuenta con ese correo: nada aquí delata a un miembro
// (docs/legacy/security.md, «Beta allowlist» y «Account enumeration»).
import type { BetterAuthPlugin, GenericEndpointContext } from 'better-auth'
import { APIError, createAuthMiddleware, isAPIError } from 'better-auth/api'
import { buildSyntheticUserOutput, parseUserOutput } from 'better-auth/db'

import { betaAllowsWith, NO_PANEL_TESTERS, type BetaTesters } from './beta-testers'
import { membersMode } from './flags'

type Env = Record<string, string | undefined>

/** El 401 que Better Auth da a un correo o una clave que no valen: el rechazo de la beta lo copia. */
const WRONG_CREDENTIALS = {
  message: 'Invalid email or password',
  code: 'INVALID_EMAIL_OR_PASSWORD',
}

/** A dónde vuelve quien abre un enlace de verificación sin estar en la lista (pantalla de /entrar). */
const BETA_CLOSED_URL = '/entrar?error=BETA_CLOSED'

// Los errores que Better Auth da antes de mirar si el correo existe (BASE_ERROR_CODES).
const INVALID_EMAIL = { code: 'INVALID_EMAIL', message: 'Invalid email' }
const INVALID_PASSWORD = { code: 'INVALID_PASSWORD', message: 'Invalid password' }
const PASSWORD_TOO_SHORT = { code: 'PASSWORD_TOO_SHORT', message: 'Password too short' }
const PASSWORD_TOO_LONG = { code: 'PASSWORD_TOO_LONG', message: 'Password too long' }
const VALIDATION = {
  code: 'VALIDATION_ERROR',
  message: '[body.name] Invalid input: expected string',
}

// La expresión de `z.email()` de Zod 4, que es la que Better Auth aplica al correo.
const EMAIL =
  /^(?!\.)(?!.*\.\.)([A-Za-z0-9_'+\-.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9-]*\.)+[A-Za-z]{2,}$/

/** El correo del cuerpo de la petición, sin tocar el cuerpo que leerá Better Auth. */
async function emailOf(request: Request): Promise<string> {
  // Un cuerpo que no es JSON se queda sin correo, y Better Auth lo rechaza.
  const body: unknown = await request
    .clone()
    .json()
    .catch(() => undefined)
  const email = (body as { email?: unknown } | undefined)?.email
  return typeof email === 'string' ? email : ''
}

/**
 * Gancho de `databaseHooks.session.create.before`: nadie fuera de la lista abre sesión, ni con
 * correo y clave ni con OAuth ni con un enlace. Cubre al miembro creado antes de la lista y a
 * la lista que se encoge. `false` aborta la creación de la sesión.
 */
export async function allowSessionCreate(
  session: { userId: string },
  env: Env,
  emailOfMember: (id: string) => Promise<string | undefined>,
  testers: BetaTesters = NO_PANEL_TESTERS,
): Promise<boolean> {
  if (membersMode(env) !== 'beta') return true
  const email = await emailOfMember(session.userId)
  return email !== undefined && (await betaAllowsWith(env, email, testers))
}

/**
 * El cuerpo con el que Better Auth responde a un registro cuyo correo ya existe: `token: null` y
 * un usuario inventado, igual que el de un registro nuevo.
 */
export function syntheticSignUp(
  { options, generateId }: Pick<GenericEndpointContext['context'], 'options' | 'generateId'>,
  { name, email, image }: { name: string; email: string; image?: unknown },
) {
  const now = new Date()
  const synthetic = buildSyntheticUserOutput(options, {
    id: generateId({ model: 'user' }) || crypto.randomUUID(),
    name,
    email: email.toLowerCase(),
    emailVerified: false,
    image: typeof image === 'string' ? image : null,
    createdAt: now,
    updatedAt: now,
  })
  return {
    token: null,
    user: parseUserOutput(options, synthetic as Parameters<typeof parseUserOutput>[1]),
  }
}

/**
 * La beta como complemento de Better Auth:
 * - Entrar con un correo fuera de la lista se corta antes de mirar si existe, con el mismo 401
 *   de una clave que no vale, tenga o no cuenta.
 * - Registrarse con un correo fuera de la lista responde lo mismo que Better Auth a un registro
 *   cuyo correo ya existe (200, `token: null` y un usuario inventado): «revisa tu correo», sin
 *   crear nada ni enviar nada. Así no se distingue a un miembro anterior a la lista, ni a uno
 *   de la lista, de un correo cualquiera. Va en un `hooks.before`, no en `onRequest`, para
 *   pasar por Turnstile como un registro de la lista y por `haveIBeenPwned` (que envuelve
 *   `password.hash`); y responde siempre él mismo: nunca llega al registro de verdad.
 * - Una sesión que ya existía de un miembro que dejó de estar en la lista se lee como «sin
 *   sesión» (`/get-session`, que es por donde `getViewer` la lee): /api/me y /api/progress
 *   lo ven como anónimo sin esperar a que caduque la cookie.
 */
export function memberBeta(env: Env, testers: BetaTesters = NO_PANEL_TESTERS): BetterAuthPlugin {
  return {
    id: 'member-beta',
    onRequest: async (request, ctx) => {
      if (request.method !== 'POST') return
      const basePath = (ctx.options.basePath ?? '/api/auth').replace(/\/$/, '')
      const route = new URL(request.url).pathname.replace(/\/$/, '').slice(basePath.length)
      if (route !== '/sign-in/email') return
      if (await betaAllowsWith(env, await emailOf(request), testers)) return
      return { response: Response.json(WRONG_CREDENTIALS, { status: 401 }) }
    },
    hooks: {
      before: [
        {
          matcher: (context) => context.path === '/sign-up/email',
          handler: createAuthMiddleware(async (ctx) => {
            const body = (ctx.body ?? {}) as Record<string, unknown>
            const { name, email, password, image } = body
            if (typeof email === 'string' && (await betaAllowsWith(env, email, testers))) return
            if (membersMode(env) !== 'beta') return
            // Las comprobaciones que Better Auth hace antes de mirar si el correo existe: así
            // un cuerpo malo falla igual dentro y fuera de la lista.
            if (typeof name !== 'string') throw APIError.from('BAD_REQUEST', VALIDATION)
            if (typeof email !== 'string' || !EMAIL.test(email)) {
              throw APIError.from('BAD_REQUEST', INVALID_EMAIL)
            }
            if (!password || typeof password !== 'string') {
              throw APIError.from('BAD_REQUEST', INVALID_PASSWORD)
            }
            const { minPasswordLength, maxPasswordLength } = ctx.context.password.config
            if (password.length < minPasswordLength) {
              throw APIError.from('BAD_REQUEST', PASSWORD_TOO_SHORT)
            }
            if (password.length > maxPasswordLength) {
              throw APIError.from('BAD_REQUEST', PASSWORD_TOO_LONG)
            }
            // Mismo trabajo que el registro de un correo que ya existe, para el mismo tiempo; y
            // aquí `haveIBeenPwned` rechaza las claves filtradas como en cualquier registro.
            await ctx.context.password.hash(password)
            return ctx.json(syntheticSignUp(ctx.context, { name, email, image }))
          }),
        },
      ],
      after: [
        {
          // Un miembro anterior a la lista (o que la lista dejó fuera) abre su enlace de
          // verificación: `autoSignInAfterVerification` pide una sesión y el gancho de la beta
          // la rechaza, y Better Auth responde 500. Vuelve a /entrar con el motivo, sin sesión.
          matcher: (context) => context.path === '/verify-email',
          handler: createAuthMiddleware(async (ctx) => {
            const returned = ctx.context.returned
            if (!isAPIError(returned) || returned.body?.code !== 'FAILED_TO_CREATE_SESSION') return
            if (membersMode(env) !== 'beta') return
            return new Response(null, { status: 302, headers: { location: BETA_CLOSED_URL } })
          }),
        },
        {
          matcher: (context) => context.path === '/get-session',
          handler: createAuthMiddleware(async (ctx) => {
            const returned = ctx.context.returned as { user?: { email?: unknown } } | null
            const email = returned?.user?.email
            if (typeof email !== 'string' || (await betaAllowsWith(env, email, testers))) return
            return ctx.json(null)
          }),
        },
      ],
    },
  }
}
