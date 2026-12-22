// Los códigos de un solo uso que confirman al miembro antes de una acción delicada de su cuenta
// (SA-03): descargar sus datos y borrar la cuenta. La página pide un código, el servidor lo manda
// al correo de la cuenta y devuelve un `challenge`, un testigo que solo tiene la página que lo
// pidió. La acción vale cuando llegan los dos: el código del correo y ese testigo.
//
// Se guardan en `member_verification`, la tabla de verificaciones de Better Auth, sin columnas
// nuevas: una fila por miembro y acción (`account-code:<acción>:<id>`), con `expires_at`, y el
// valor es un JSON con `userId` (así `deleteAccountData` la borra con la cuenta) y los HMAC del
// código y del testigo con el secreto de Better Auth; nunca el código en claro. Pedir otro
// código sustituye al anterior. Usarlo lo borra en la misma sentencia que lo comprueba, así que
// dos peticiones a la vez no lo gastan dos veces.
import { createHmac, randomBytes, randomInt, randomUUID } from 'node:crypto'

import { and, eq, gt, sql } from '@payloadcms/db-postgres/drizzle'

import { memberVerification } from './schema'
import type { Drizzle } from './viewer'

export type AccountCodeAction = 'export' | 'delete'

export const ACCOUNT_CODE_ACTIONS: readonly AccountCodeAction[] = ['export', 'delete']

/** Lo que vive un código desde que se manda. */
export const ACCOUNT_CODE_TTL_MS = 10 * 60_000
export const ACCOUNT_CODE_DIGITS = 6
const CODE_PATTERN = new RegExp(`^\\d{${ACCOUNT_CODE_DIGITS}}$`)
/** El testigo: 24 bytes aleatorios en base64url (32 caracteres). */
const CHALLENGE_PATTERN = /^[A-Za-z0-9_-]{32}$/

export type AccountCodeTarget = {
  memberId: string
  action: AccountCodeAction
  /** El secreto de Better Auth: firma el código y el testigo guardados. */
  secret: string
}

export function isAccountCodeAction(value: unknown): value is AccountCodeAction {
  return typeof value === 'string' && (ACCOUNT_CODE_ACTIONS as readonly string[]).includes(value)
}

export function accountCodeIdentifier(action: AccountCodeAction, memberId: string): string {
  return `account-code:${action}:${memberId}`
}

function digest(secret: string, label: string, value: string): string {
  return createHmac('sha256', secret).update(`${label}:${value}`).digest('base64url')
}

/** El valor guardado: siempre el mismo texto para el mismo código y testigo. */
function storedValue(target: AccountCodeTarget, code: string, challenge: string): string {
  return JSON.stringify({
    userId: target.memberId,
    action: target.action,
    code: digest(target.secret, 'code', code),
    challenge: digest(target.secret, 'challenge', challenge),
  })
}

/**
 * Crea un código nuevo para este miembro y acción, y borra el que hubiera. Devuelve el código,
 * que va solo al correo, y el testigo, que va solo a la página.
 */
export async function issueAccountCode(
  db: Drizzle,
  target: AccountCodeTarget,
  now: number,
): Promise<{ code: string; challenge: string }> {
  const code = String(randomInt(0, 10 ** ACCOUNT_CODE_DIGITS)).padStart(ACCOUNT_CODE_DIGITS, '0')
  const challenge = randomBytes(24).toString('base64url')
  const identifier = accountCodeIdentifier(target.action, target.memberId)
  await db.transaction(async (tx) => {
    // Dos peticiones a la vez no dejan dos códigos vivos: la segunda espera a la primera.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${identifier}))`)
    await tx.delete(memberVerification).where(eq(memberVerification.identifier, identifier))
    await tx.insert(memberVerification).values({
      id: randomUUID(),
      identifier,
      value: storedValue(target, code, challenge),
      expiresAt: new Date(now + ACCOUNT_CODE_TTL_MS),
      createdAt: new Date(now),
      updatedAt: new Date(now),
    })
  })
  return { code, challenge }
}

/**
 * Gasta el código: `true` solo si el código y el testigo son los del último que se pidió para
 * este miembro y acción y no ha caducado. Un código equivocado no gasta el bueno; quien llama
 * limita los intentos.
 */
export async function consumeAccountCode(
  db: Drizzle,
  target: AccountCodeTarget,
  given: { code: string; challenge: string },
  now: number,
): Promise<boolean> {
  if (!CODE_PATTERN.test(given.code) || !CHALLENGE_PATTERN.test(given.challenge)) return false
  const removed = await db
    .delete(memberVerification)
    .where(
      and(
        eq(memberVerification.identifier, accountCodeIdentifier(target.action, target.memberId)),
        eq(memberVerification.value, storedValue(target, given.code, given.challenge)),
        gt(memberVerification.expiresAt, new Date(now)),
      ),
    )
    .returning({ id: memberVerification.id })
  return removed.length > 0
}
