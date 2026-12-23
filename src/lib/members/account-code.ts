// Los códigos de un solo uso que confirman al miembro antes de una acción delicada de su cuenta
// (SA-03): descargar sus datos y borrar la cuenta. La página pide un código, el servidor lo manda
// al correo de la cuenta y devuelve un `challenge`, un testigo que solo tiene la página que lo
// pidió. La acción vale cuando llegan los dos: el código del correo y ese testigo.
//
// Se guardan en `member_verification`, la tabla de verificaciones de Better Auth, sin columnas
// nuevas: una fila por miembro y acción (`account-code:<acción>:<id>`), con `expires_at`, y el
// valor es un JSON con `userId` (así `deleteAccountData` la borra con la cuenta) y los HMAC del
// código y del testigo con el secreto de Better Auth; nunca el código en claro. Pedir otro
// código sustituye al anterior, cuando el correo del nuevo ya salió; el nuevo se guarda antes de
// mandarlo, para que nunca llegue uno que no vale. Usarlo lo borra en la misma sentencia que lo
// comprueba, así que dos peticiones a la vez no lo gastan dos veces.
import { createHmac, randomBytes, randomInt, randomUUID } from 'node:crypto'

import { and, eq, gt, sql } from '@payloadcms/db-postgres/drizzle'

import { holdMember } from './locks'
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

export type AccountCode = {
  /** Las seis cifras: van solo al correo. */
  code: string
  /** El testigo: va solo a la página que pidió el código. */
  challenge: string
}

/** Un código y su testigo, nuevos. No valen hasta que se guardan. */
export function newAccountCode(): AccountCode {
  return {
    code: String(randomInt(0, 10 ** ACCOUNT_CODE_DIGITS)).padStart(ACCOUNT_CODE_DIGITS, '0'),
    challenge: randomBytes(24).toString('base64url'),
  }
}

function codeRow(target: AccountCodeTarget, { code, challenge }: AccountCode, now: number) {
  return {
    id: randomUUID(),
    identifier: accountCodeIdentifier(target.action, target.memberId),
    value: storedValue(target, code, challenge),
    expiresAt: new Date(now + ACCOUNT_CODE_TTL_MS),
    createdAt: new Date(now),
    updatedAt: new Date(now),
  }
}

function isThisCode(target: AccountCodeTarget, { code, challenge }: AccountCode) {
  return and(
    eq(memberVerification.identifier, accountCodeIdentifier(target.action, target.memberId)),
    eq(memberVerification.value, storedValue(target, code, challenge)),
  )
}

/**
 * Guarda el código junto al que hubiera, antes de mandar su correo: si la base falla no sale
 * ningún correo. El anterior sigue valiendo hasta `saveAccountCode`. Sin la cuenta no guarda nada
 * y devuelve `false`.
 */
export async function prepareAccountCode(
  db: Drizzle,
  target: AccountCodeTarget,
  fresh: AccountCode,
  now: number,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    if (!(await holdMember(tx, target.memberId))) return false
    await tx.insert(memberVerification).values(codeRow(target, fresh, now))
    return true
  })
}

/** Quita un código preparado cuyo correo no salió. */
export async function dropAccountCode(
  db: Drizzle,
  target: AccountCodeTarget,
  fresh: AccountCode,
): Promise<void> {
  await db.delete(memberVerification).where(isThisCode(target, fresh))
}

/** Si este código sigue guardado: otra petición pudo quitarlo mientras salía su correo. */
export async function accountCodeStands(
  db: Drizzle,
  target: AccountCodeTarget,
  fresh: AccountCode,
): Promise<boolean> {
  const rows = await db
    .select({ id: memberVerification.id })
    .from(memberVerification)
    .where(isThisCode(target, fresh))
  return rows.length > 0
}

/**
 * Deja este código como el único de este miembro y acción, en una transacción. Se llama cuando el
 * correo ya salió: de dos peticiones a la vez vale el último correo que sale, aunque la otra
 * hubiera quitado ya el que se preparó aquí. Si la cuenta se borró mientras tanto no queda ninguno
 * y devuelve `false`: la fila quedaría sin dueño.
 */
export async function saveAccountCode(
  db: Drizzle,
  target: AccountCodeTarget,
  fresh: AccountCode,
  now: number,
): Promise<boolean> {
  const identifier = accountCodeIdentifier(target.action, target.memberId)
  return db.transaction(async (tx) => {
    const owner = await holdMember(tx, target.memberId)
    // Dos peticiones a la vez no dejan dos códigos vivos: la segunda espera a la primera.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${identifier}))`)
    await tx.delete(memberVerification).where(eq(memberVerification.identifier, identifier))
    if (owner) await tx.insert(memberVerification).values(codeRow(target, fresh, now))
    return owner
  })
}

/**
 * Gasta el código: `true` solo si el código y el testigo son los del último que se pidió para
 * este miembro y acción y no ha caducado. Un código equivocado no gasta el bueno; quien llama
 * limita los intentos.
 */
export async function consumeAccountCode(
  db: Drizzle,
  target: AccountCodeTarget,
  given: AccountCode,
  now: number,
): Promise<boolean> {
  if (!CODE_PATTERN.test(given.code) || !CHALLENGE_PATTERN.test(given.challenge)) return false
  const removed = await db
    .delete(memberVerification)
    .where(and(isThisCode(target, given), gt(memberVerification.expiresAt, new Date(now))))
    .returning({ id: memberVerification.id })
  return removed.length > 0
}
