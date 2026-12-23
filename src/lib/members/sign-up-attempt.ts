// Un registro, de principio a fin. Varias piezas reparten su trabajo entre los ganchos de Better
// Auth (el cupo del día en sign-up-cap.ts, el navegador en devices.ts) y necesitan saber, con la
// respuesta ya hecha, si la cuenta se creó. Cada petición lleva su `SignUpAttempt`, y al terminar
// cada pieza cierra lo suyo.
//
// Aquí vive además que un registro sea todo o nada, con correo o con un proveedor: el miembro y su
// cuenta se guardan en dos pasos, y si el segundo falla el miembro se borra, para que ese correo
// pueda volver a registrarse. Better Auth sabe hacerlo en una transacción, pero la suya abarca el
// registro entero, con la consulta a haveibeenpwned dentro, y retendría una conexión todo ese
// tiempo.
import { AsyncLocalStorage } from 'node:async_hooks'

import { and, eq, notExists } from '@payloadcms/db-postgres/drizzle'
import { captureException } from '@sentry/nextjs'
import type { BetterAuthPlugin } from 'better-auth'
import { createAuthMiddleware, isAPIError } from 'better-auth/api'

import { syntheticSignUp } from './beta'
import { member, memberAccount } from './schema'
import type { SignUpKeys } from './sign-up-cap'
import type { Drizzle } from './viewer'

const SIGN_UP_PATH = '/sign-up/email'

/** Lo que pasó durante una petición. */
export type SignUpAttempt = {
  /** El miembro que creó esta petición, con correo o con un proveedor. */
  memberId?: string
  /** Si se guardó una cuenta en `member_account`. */
  accountCreated?: boolean
  /** El cupo del día que tomó (sign-up-cap.ts). */
  slot?: SignUpKeys
  /**
   * El navegador y el correo, los dos como HMAC, el correo para buscar su miembro y la clave del
   * sitio que tomó mientras dura (devices.ts).
   */
  device?: { hash: string; emailHash: string; email: string; hold?: string }
}

/** Cierra lo que una pieza dejó abierto. `accepted`: la petición respondió bien. Nunca lanza. */
export type SettleAttempt = (attempt: SignUpAttempt, accepted: boolean) => Promise<void>

export type SignUpAttempts = ReturnType<typeof signUpAttempts>

export function signUpAttempts() {
  const storage = new AsyncLocalStorage<SignUpAttempt>()
  return {
    current: () => storage.getStore(),
    /** Envuelve `auth.handler`: al terminar, haya respondido o lanzado, cada pieza cierra lo suyo. */
    handler:
      (handle: (request: Request) => Promise<Response>, settlers: SettleAttempt[]) =>
      async (request: Request): Promise<Response> => {
        const attempt: SignUpAttempt = {}
        let accepted = false
        try {
          const response = await storage.run(attempt, () => handle(request))
          accepted = response.ok
          return response
        } finally {
          for (const settle of settlers) await settle(attempt, accepted)
        }
      },
  }
}

/** El registro todo o nada, y la misma respuesta para dos registros con correo simultáneos e iguales. */
export function memberSignUpAtomic(db: Drizzle, attempts: SignUpAttempts) {
  const plugin: BetterAuthPlugin = {
    id: 'member-sign-up-atomic',
    hooks: {
      after: [
        {
          // Dos registros a la vez con el mismo correo: la base deja pasar uno, y el otro ya es
          // el de un correo registrado. Recibe la misma respuesta que cualquiera de los dos.
          matcher: (context) => context.path === SIGN_UP_PATH,
          handler: createAuthMiddleware(async (ctx) => {
            const { returned } = ctx.context
            if (!isAPIError(returned) || returned.body?.code !== 'FAILED_TO_CREATE_USER') return
            const { name, email, image } = ctx.body as Record<string, string>
            const found = await ctx.context.internalAdapter.findUserByEmail(email!.toLowerCase())
            if (!found) return
            // Un `Response` y no `ctx.json`: Better Auth guarda el código del error aunque el gancho
            // cambie el cuerpo, y las cookies ya puestas se añaden igual.
            return Response.json(
              syntheticSignUp(ctx.context, { name: name!, email: email!, image }),
            )
          }),
        },
      ],
    },
  }

  /** Un miembro recién creado sin cuenta no puede entrar ni volver a registrarse: se borra. */
  const settle: SettleAttempt = async ({ memberId, accountCreated }) => {
    if (!memberId || accountCreated) return
    try {
      const accounts = db
        .select({ id: memberAccount.id })
        .from(memberAccount)
        .where(eq(memberAccount.userId, memberId))
      await db.delete(member).where(and(eq(member.id, memberId), notExists(accounts)))
    } catch (error) {
      // Se queda a medias, pero no perdido: su dueño entra con el enlace de verificación o el de
      // la clave, que llegan a su correo.
      captureException(error, { tags: { operation: 'sign-up-rollback' } })
    }
  }

  return {
    plugin,
    settle,
    afterUserCreate(user: { id: string }): void {
      const attempt = attempts.current()
      if (attempt) attempt.memberId = user.id
    },
    afterAccountCreate(): void {
      const attempt = attempts.current()
      if (attempt) attempt.accountCreated = true
    },
  }
}
