// Los apoyos que llegan y el Premium que dan. Un pago con cuenta conocida da su derecho en el
// momento; uno sin ella espera en `member_support_payment` hasta que la persona entre con ese
// correo o el panel lo asigne.
//
// Todo pasa por `give`, dentro de una transacción que retiene primero al miembro: dos apoyos a la
// vez se turnan y cada uno se suma al anterior.
import { randomInt } from 'node:crypto'

import { and, asc, eq, gt, isNull, lt } from '@payloadcms/db-postgres/drizzle'

import { deviceHmac } from '@/lib/members/devices'
import { premiumEndsAt } from '@/lib/members/entitlements'
import {
  member,
  memberEntitlement,
  memberSupportLink,
  memberSupportPayment,
} from '@/lib/members/schema'
import { sweeper } from '@/lib/members/sweeper'
import type { Drizzle } from '@/lib/members/viewer'

import { CODE_ALPHABET } from './kofi'
import { SUPPORT_DAYS, SUPPORT_PLAN, supportDays, supportEnd } from './rules'

type Tx = Parameters<Parameters<Drizzle['transaction']>[0]>[0]
type Env = Record<string, string | undefined>
type Waiting = Pick<
  typeof memberSupportPayment.$inferSelect,
  'id' | 'source' | 'ref' | 'amountCents' | 'currency'
>

export type NewPayment = {
  source: 'kofi'
  ref: string
  /** De quién es, para darlo después; `null` si solo lo puede dar el panel. */
  payerKey: string | null
  payerName: string | null
  amountCents: number | null
  currency: string | null
  paidAt: Date
  keepUntil: Date
}

/** El correo de un pago, irreconocible: se compara con el de las cuentas sin guardarlo. */
export function emailKey(env: Env, email: string): string {
  const secret = env.BETTER_AUTH_SECRET?.trim()
  if (!secret) throw new Error('Sin BETTER_AUTH_SECRET no se reconocen los apoyos')
  return deviceHmac(secret, 'email', email.trim().toLowerCase())
}

/** Retiene al miembro hasta el final de la transacción y dice si existe. */
async function lockMember(tx: Tx, memberId: string): Promise<boolean> {
  const [found] = await tx
    .select({ id: member.id })
    .from(member)
    .where(eq(member.id, memberId))
    .for('update')
  return found !== undefined
}

/**
 * Da un pago a un miembro ya retenido. `false` si otro lo dio antes o ya pasó su plazo. `chosen`: los
 * días de uno en otra moneda, que los elige el panel; los de uno en euros los dice su importe.
 */
async function give(
  tx: Tx,
  memberId: string,
  payment: Waiting,
  now: Date,
  chosen = SUPPORT_DAYS,
): Promise<boolean> {
  const days = supportDays(payment.amountCents, payment.currency) ?? chosen
  const taken = await tx
    .update(memberSupportPayment)
    .set({ memberId, payerName: null, days })
    .where(
      and(
        eq(memberSupportPayment.id, payment.id),
        isNull(memberSupportPayment.memberId),
        gt(memberSupportPayment.keepUntil, now),
      ),
    )
    .returning({ id: memberSupportPayment.id })
  if (taken.length === 0) return false

  const rights = await tx
    .select({
      status: memberEntitlement.status,
      currentPeriodEnd: memberEntitlement.currentPeriodEnd,
    })
    .from(memberEntitlement)
    .where(eq(memberEntitlement.memberId, memberId))
  await tx.insert(memberEntitlement).values({
    memberId,
    source: payment.source,
    plan: SUPPORT_PLAN,
    status: 'active',
    currentPeriodEnd: supportEnd(premiumEndsAt(rights, now), now, days),
    providerRef: payment.ref,
  })
  return true
}

/**
 * Guarda un pago y, si se sabe de qué cuenta es, da su Premium. Repetirlo no hace nada: el id del
 * pago es único. Las dos cosas van juntas, así que un fallo a medias se puede volver a mandar.
 */
export async function receivePayment(
  db: Drizzle,
  payment: NewPayment,
  { memberId, now }: { memberId: string | null; now: Date },
): Promise<'given' | 'waiting' | 'repeated'> {
  return db.transaction(async (tx) => {
    const known = memberId !== null && (await lockMember(tx, memberId))
    const [saved] = await tx
      .insert(memberSupportPayment)
      .values(payment)
      .onConflictDoNothing({ target: [memberSupportPayment.source, memberSupportPayment.ref] })
      .returning()
    if (!saved) return 'repeated'
    if (!known) return 'waiting'
    await give(tx, memberId, saved, now)
    return 'given'
  })
}

/**
 * Da a un miembro los pagos que esperaban por él: los de su correo, si lo verificó. Devuelve
 * cuántos dio.
 */
export async function claimSupport(
  db: Drizzle,
  memberId: string,
  { env, now }: { env: Env; now: Date },
): Promise<number> {
  const [who] = await db
    .select({ email: member.email, emailVerified: member.emailVerified })
    .from(member)
    .where(eq(member.id, memberId))
  if (!who?.emailVerified) return 0
  const waiting = await db
    .select()
    .from(memberSupportPayment)
    .where(
      and(
        isNull(memberSupportPayment.memberId),
        eq(memberSupportPayment.source, 'kofi'),
        eq(memberSupportPayment.payerKey, emailKey(env, who.email)),
      ),
    )
    .orderBy(asc(memberSupportPayment.paidAt), asc(memberSupportPayment.id))
  if (waiting.length === 0) return 0
  return db.transaction(async (tx) => {
    if (!(await lockMember(tx, memberId))) return 0
    let given = 0
    for (const payment of waiting) if (await give(tx, memberId, payment, now)) given += 1
    return given
  })
}

/** Da un pago concreto a una cuenta concreta (panel). `false` si ya no espera o no hay cuenta. */
export async function givePayment(
  db: Drizzle,
  {
    paymentId,
    memberId,
    now,
    days,
  }: { paymentId: string; memberId: string; now: Date; days?: number | undefined },
): Promise<boolean> {
  return db.transaction(async (tx) => {
    if (!(await lockMember(tx, memberId))) return false
    const [payment] = await tx
      .select()
      .from(memberSupportPayment)
      .where(eq(memberSupportPayment.id, paymentId))
    return payment !== undefined && give(tx, memberId, payment, now, days)
  })
}

/** La cuenta que lleva ese código. */
export async function memberOfCode(db: Drizzle, code: string): Promise<string | null> {
  const [found] = await db
    .select({ id: memberSupportLink.memberId })
    .from(memberSupportLink)
    .where(eq(memberSupportLink.code, code))
  return found?.id ?? null
}

/** La cuenta con ese correo, si lo verificó: sin verificar puede ser de otra persona. */
export async function memberOfEmail(db: Drizzle, email: string): Promise<string | null> {
  const [found] = await db
    .select({ id: member.id })
    .from(member)
    .where(and(eq(member.email, email.trim().toLowerCase()), eq(member.emailVerified, true)))
  return found?.id ?? null
}

const newCode = () =>
  `TA-${Array.from({ length: 8 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('')}`

/** El código de un miembro para el mensaje de Ko-fi. La primera vez lo crea; ya no cambia. */
export async function supportCodeOf(db: Drizzle, memberId: string): Promise<string> {
  const read = () =>
    db
      .select({ code: memberSupportLink.code })
      .from(memberSupportLink)
      .where(eq(memberSupportLink.memberId, memberId))
  const [found] = await read()
  if (found) return found.code
  await db
    .insert(memberSupportLink)
    .values({ memberId, code: newCode() })
    .onConflictDoNothing({ target: memberSupportLink.memberId })
  const [created] = await read()
  if (!created) throw new Error('No se pudo crear el código de apoyo')
  return created.code
}

/** Borra los pagos que nadie reclamó a tiempo. */
export const sweepWaiting = (db: Drizzle, now: number) =>
  db
    .delete(memberSupportPayment)
    .where(
      and(isNull(memberSupportPayment.memberId), lt(memberSupportPayment.keepUntil, new Date(now))),
    )

/** Lo mismo, como mucho una vez por hora y proceso: va con las entradas de cualquiera. */
export const sweepSupport = sweeper('support-sweep', sweepWaiting)
