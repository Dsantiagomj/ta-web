// La beta cerrada del servidor (OPS-3). Con `MEMBERS_ENABLED=1` y `MEMBERS_BETA_EMAILS`, solo
// los correos de la lista se registran, entran y reciben correo (flags.ts decide el modo). El
// rechazo es el mismo exista o no una cuenta con ese correo: nada aquí delata a un miembro
// (docs/legacy/security.md, «Beta allowlist» y «Account enumeration»).
import type { BetterAuthPlugin } from 'better-auth'
import { createAuthMiddleware } from 'better-auth/api'

import { betaAllows, membersMode } from './flags'

type Env = Record<string, string | undefined>

/** El 401 que Better Auth da a un correo o una clave que no valen: el rechazo de la beta lo copia. */
const WRONG_CREDENTIALS = {
  message: 'Invalid email or password',
  code: 'INVALID_EMAIL_OR_PASSWORD',
}

/** El correo del cuerpo de la petición, sin tocar el cuerpo que leerá Better Auth. */
async function emailOf(request: Request): Promise<string> {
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
): Promise<boolean> {
  if (membersMode(env) !== 'beta') return true
  const email = await emailOfMember(session.userId)
  return email !== undefined && betaAllows(env, email)
}

/**
 * La beta como complemento de Better Auth:
 * - Registrarse o entrar con un correo fuera de la lista se corta antes de mirar si existe:
 *   el registro con un 403 y la entrada con el mismo 401 de una clave que no vale, tengan o no
 *   cuenta. Sin esto, el registro de un miembro anterior a la lista (que Better Auth responde
 *   200 aparte) y el de un correo nuevo se distinguirían.
 * - Una sesión que ya existía de un miembro que dejó de estar en la lista se lee como «sin
 *   sesión» (`/get-session`, que es por donde `getViewer` la lee): /api/me y /api/progress
 *   lo ven como anónimo sin esperar a que caduque la cookie.
 */
export function memberBeta(env: Env): BetterAuthPlugin {
  return {
    id: 'member-beta',
    onRequest: async (request, ctx) => {
      if (request.method !== 'POST') return
      const basePath = (ctx.options.basePath ?? '/api/auth').replace(/\/$/, '')
      const route = new URL(request.url).pathname.replace(/\/$/, '').slice(basePath.length)
      if (route !== '/sign-up/email' && route !== '/sign-in/email') return
      if (betaAllows(env, await emailOf(request))) return
      return {
        response:
          route === '/sign-up/email'
            ? Response.json(
                { code: 'MEMBERS_BETA_CLOSED', message: 'Sign-up is closed to this email' },
                { status: 403 },
              )
            : Response.json(WRONG_CREDENTIALS, { status: 401 }),
      }
    },
    hooks: {
      after: [
        {
          matcher: (context) => context.path === '/get-session',
          handler: createAuthMiddleware(async (ctx) => {
            const returned = ctx.context.returned as { user?: { email?: unknown } } | null
            const email = returned?.user?.email
            if (typeof email !== 'string' || betaAllows(env, email)) return
            return ctx.json(null)
          }),
        },
      ],
    },
  }
}
