// LOCK-4 (S21): por qué se cerró una sesión que el navegador aún cree abierta. El recorte del
// límite de dispositivos (session-limit.ts) apunta las que cierra; /entrar lee el token de la
// cookie que quedó en el navegador y, si el límite la cerró, lo cuenta. Los viejos de todas las
// cuentas los borra session-cleanup.ts. Solo se guarda un SHA-256 del token: con la tabla no se
// puede abrir ninguna sesión.
import { createHash } from 'node:crypto'

import { and, eq, lt } from '@payloadcms/db-postgres/drizzle'

import { memberClosedSession } from './schema'
import type { Drizzle } from './viewer'

/** El motivo que apunta el límite de dispositivos de la cuenta gratis. */
export const CLOSED_BY_DEVICE_LIMIT = 'device-limit'

/**
 * Cuánto se recuerda un cierre: lo que dura una sesión (`SESSION_EXPIRES_IN_SECONDS` de auth.ts,
 * 30 días). La cookie caduca a la vez, así que después nadie puede preguntar por él. Va escrito
 * aquí y no importado: auth.ts carga este módulo (a través de session-limit.ts).
 */
export const CLOSED_SESSION_KEEP_MS = 30 * 24 * 60 * 60 * 1000

// La cookie de sesión de Better Auth (auth.ts, MEMBER_SESSION_COOKIE); con un origen https lleva
// el prefijo __Secure-.
const SESSION_COOKIES = ['__Secure-ta-session', 'ta-session']

export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

/**
 * El token de la cookie de sesión de una cabecera `Cookie`, o null. Better Auth la firma como
 * `<token>.<firma>`; la firma no se comprueba: el token solo sirve para buscar su hash y la
 * respuesta es un aviso, nunca una sesión.
 */
export function sessionTokenFromCookies(header: string | null | undefined): string | null {
  if (!header) return null
  const cookies = new Map<string, string>()
  for (const part of header.split(';')) {
    const at = part.indexOf('=')
    if (at > 0) cookies.set(part.slice(0, at).trim(), part.slice(at + 1).trim())
  }
  for (const name of SESSION_COOKIES) {
    const value = cookies.get(name)
    if (value === undefined) continue
    const token = value.split('.')[0]
    if (token) return token
  }
  return null
}

/**
 * Apunta las sesiones que acaba de cerrar el límite y olvida los cierres de ese miembro más
 * viejos que una sesión. Va dentro de la transacción del recorte.
 */
export async function recordClosedSessions(
  db: Pick<Drizzle, 'insert' | 'delete'>,
  { memberId, tokens, now }: { memberId: string; tokens: string[]; now: Date },
): Promise<void> {
  await db
    .delete(memberClosedSession)
    .where(
      and(
        eq(memberClosedSession.memberId, memberId),
        lt(memberClosedSession.closedAt, new Date(now.getTime() - CLOSED_SESSION_KEEP_MS)),
      ),
    )
  if (tokens.length === 0) return
  await db
    .insert(memberClosedSession)
    .values(
      tokens.map((token) => ({
        tokenHash: hashSessionToken(token),
        memberId,
        reason: CLOSED_BY_DEVICE_LIMIT,
        closedAt: now,
      })),
    )
    .onConflictDoNothing()
}

/** Por qué se cerró la sesión de ese token, o null si no consta (abierta, caducada, cerrada a mano). */
export async function closedSessionReason(db: Drizzle, token: string): Promise<string | null> {
  const [row] = await db
    .select({ reason: memberClosedSession.reason })
    .from(memberClosedSession)
    .where(eq(memberClosedSession.tokenHash, hashSessionToken(token)))
  return row?.reason ?? null
}
