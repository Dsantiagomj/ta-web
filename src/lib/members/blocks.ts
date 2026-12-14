// Las cuentas que el panel bloqueó (/admin/dispositivos, device-report.ts): no abren sesión.
// Aparte del informe para que auth.ts no cargue el código del panel.
import { eq } from '@payloadcms/db-postgres/drizzle'
import type { BetterAuthPlugin } from 'better-auth'
import { createAuthMiddleware, isAPIError } from 'better-auth/api'

import { memberBlock } from './schema'
import type { Drizzle } from './viewer'

/** El rechazo de una sesión de una cuenta bloqueada; `auth-strings.ts` traduce el código. */
export const MEMBER_BLOCKED = { code: 'MEMBER_BLOCKED', message: 'This account is blocked' }
/** A dónde vuelve el enlace de verificación de una cuenta bloqueada. */
export const MEMBER_BLOCKED_URL = `/entrar?error=${MEMBER_BLOCKED.code}`

export async function isBlocked(db: Drizzle, memberId: string): Promise<boolean> {
  const [found] = await db
    .select({ memberId: memberBlock.memberId })
    .from(memberBlock)
    .where(eq(memberBlock.memberId, memberId))
  return Boolean(found)
}

/**
 * El enlace del correo de una cuenta bloqueada: `autoSignInAfterVerification` pide una sesión,
 * el gancho la rechaza y Better Auth respondería el error en JSON a un navegador. Vuelve a
 * /entrar con el motivo, como la beta (beta.ts).
 */
export function memberBlocks(): BetterAuthPlugin {
  return {
    id: 'member-blocks',
    hooks: {
      after: [
        {
          matcher: (context) => context.path === '/verify-email',
          handler: createAuthMiddleware(async (ctx) => {
            const returned = ctx.context.returned
            if (!isAPIError(returned) || returned.body?.code !== MEMBER_BLOCKED.code) return
            return new Response(null, { status: 302, headers: { location: MEMBER_BLOCKED_URL } })
          }),
        },
      ],
    },
  }
}
