// Los apoyos sin cuenta, para el panel («Cuentas de la web»). Como grants.ts, cada función
// comprueba otra vez que quien llama es administrador.
import { and, asc, eq, gt, isNull } from '@payloadcms/db-postgres/drizzle'

import { isAdminUser } from '@/collections/editorial-access'
import { GrantError, isUuid, type GrantActor } from '@/lib/members/grants'
import { member, memberSupportPayment } from '@/lib/members/schema'
import type { Drizzle } from '@/lib/members/viewer'

import { givePayment } from './payments'

function requireAdmin(actor: GrantActor): void {
  if (!isAdminUser(actor)) throw new GrantError('forbidden', 'Solo un administrador puede.')
}

const SHOWN = 100

/** Los que esperan, el más antiguo primero. */
export async function waitingPayments(db: Drizzle, actor: GrantActor, now = new Date()) {
  requireAdmin(actor)
  return db
    .select({
      id: memberSupportPayment.id,
      source: memberSupportPayment.source,
      ref: memberSupportPayment.ref,
      name: memberSupportPayment.payerName,
      amountCents: memberSupportPayment.amountCents,
      currency: memberSupportPayment.currency,
      paidAt: memberSupportPayment.paidAt,
    })
    .from(memberSupportPayment)
    .where(and(isNull(memberSupportPayment.memberId), gt(memberSupportPayment.keepUntil, now)))
    .orderBy(asc(memberSupportPayment.paidAt))
    .limit(SHOWN)
}

export type WaitingPayment = Awaited<ReturnType<typeof waitingPayments>>[number]

/** Da un apoyo a la cuenta con ese correo. Aquí decide una persona: vale sin verificar. */
export async function assignPayment(
  db: Drizzle,
  actor: GrantActor,
  { paymentId, email, now = new Date() }: { paymentId: string; email: string; now?: Date },
): Promise<void> {
  requireAdmin(actor)
  const [found] = await db
    .select({ id: member.id })
    .from(member)
    .where(eq(member.email, email.trim().toLowerCase()))
  const given =
    found && isUuid(paymentId) && (await givePayment(db, { paymentId, memberId: found.id, now }))
  if (!given) throw new GrantError('not_found', 'Esa cuenta o ese apoyo no existe.')
}
