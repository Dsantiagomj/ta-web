// Concesión manual de Premium desde el panel (ENT-2): conceder con fecha de fin y
// revocar. La lista de cuentas está en member-list.ts. Cada función vuelve a comprobar en el servidor que quien llama es administrador del panel: el botón escondido
// en la vista no protege nada. Los miembros no son una colección de Payload, así que esto no
// pasa por la API REST de Payload; solo lo llaman las acciones de servidor de la vista.
import { and, asc, eq, gt, ne } from '@payloadcms/db-postgres/drizzle'
import type { getPayload } from 'payload'

import { isAdminUser } from '@/collections/editorial-access'
import { DAY_MS, SUPPORT_DAYS, supportEnd } from '@/lib/support/rules'

import type { EntitlementSource } from './entitlements'
import { member, memberEntitlement, memberSupportPayment } from './schema'

type Drizzle = Awaited<ReturnType<typeof getPayload>>['db']['drizzle']

/** Quien pide la operación: el usuario del panel que Payload saca de la cookie, o nadie. */
export type GrantActor = { role?: string | null } | null | undefined

export type GrantErrorCode = 'forbidden' | 'invalid' | 'not_found' | 'not_manual'

export class GrantError extends Error {
  constructor(
    readonly code: GrantErrorCode,
    message: string,
  ) {
    super(message)
    this.name = 'GrantError'
  }
}

/** El plan de las concesiones manuales: los probadores de la beta. */
export const MANUAL_PLAN = 'beta'

/** Lo que el panel puede quitar: lo suyo y los apoyos, que nadie avisa si se devuelven. */
export const REVOCABLE_SOURCES: readonly EntitlementSource[] = ['manual', 'kofi']

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Un id que no es un UUID haría fallar a Postgres. */
export const isUuid = (id: string): boolean => UUID.test(id)

function requireAdmin(actor: GrantActor): void {
  if (!isAdminUser(actor)) throw new GrantError('forbidden', 'Solo un administrador puede.')
}

// Una concesión manual dura como mucho esto: un año como 9999 no llega a la base (Postgres no
// guarda un timestamptz tan lejano y la acción respondería un 500).
const MAX_GRANT_MS = 10 * 366 * 24 * 60 * 60 * 1000

/** Da Premium a un miembro hasta `until` (concesión manual, plan beta). */
export async function grantPremium(
  db: Drizzle,
  actor: GrantActor,
  { memberId, until, now = new Date() }: { memberId: string; until: Date; now?: Date },
): Promise<void> {
  requireAdmin(actor)
  if (
    Number.isNaN(until.getTime()) ||
    until.getTime() <= now.getTime() ||
    until.getTime() > now.getTime() + MAX_GRANT_MS
  ) {
    throw new GrantError('invalid', 'La fecha de fin tiene que ser futura y en menos de 10 años.')
  }
  const [found] = await db.select({ id: member.id }).from(member).where(eq(member.id, memberId))
  if (!found) throw new GrantError('not_found', 'Ese miembro no existe.')

  await db.insert(memberEntitlement).values({
    memberId,
    source: 'manual',
    plan: MANUAL_PLAN,
    status: 'active',
    currentPeriodEnd: until,
  })
}

/**
 * Quita una concesión manual o un apoyo al instante: la fila queda `revoked` (con su fin, para el
 * historial). Los apoyos que iban detrás de uno que seguía vigente se adelantan los días que le
 * quedaban. Los derechos del proveedor de pagos los cambian solo sus avisos, no el panel.
 */
export async function revokeEntitlement(
  db: Drizzle,
  actor: GrantActor,
  { entitlementId, now = new Date() }: { entitlementId: string; now?: Date },
): Promise<void> {
  requireAdmin(actor)
  if (!isUuid(entitlementId)) throw new GrantError('not_found', 'Ese derecho no existe.')
  const [row] = await db
    .select({ source: memberEntitlement.source, memberId: memberEntitlement.memberId })
    .from(memberEntitlement)
    .where(eq(memberEntitlement.id, entitlementId))
  if (!row) throw new GrantError('not_found', 'Ese derecho no existe.')
  if (!REVOCABLE_SOURCES.includes(row.source)) {
    throw new GrantError('not_manual', 'Solo se revocan las concesiones manuales y los apoyos.')
  }

  await db.transaction(async (tx) => {
    // Retiene al miembro, como al dar un apoyo: uno que llegue a la vez espera su turno.
    await tx.select({ id: member.id }).from(member).where(eq(member.id, row.memberId)).for('update')
    const [revoked] = await tx
      .update(memberEntitlement)
      .set({ status: 'revoked', updatedAt: now })
      .where(and(eq(memberEntitlement.id, entitlementId), ne(memberEntitlement.status, 'revoked')))
      .returning({ end: memberEntitlement.currentPeriodEnd, ref: memberEntitlement.providerRef })
    const end = revoked?.end
    if (row.source !== 'kofi' || !end || end <= now) return
    const payments = await tx
      .select({ ref: memberSupportPayment.ref, days: memberSupportPayment.days })
      .from(memberSupportPayment)
      .where(eq(memberSupportPayment.memberId, row.memberId))
    const daysOf = (ref: string | null) =>
      payments.find((payment) => payment.ref === ref)?.days ?? SUPPORT_DAYS
    const later = await tx
      .select({
        id: memberEntitlement.id,
        end: memberEntitlement.currentPeriodEnd,
        ref: memberEntitlement.providerRef,
      })
      .from(memberEntitlement)
      .where(
        and(
          eq(memberEntitlement.memberId, row.memberId),
          eq(memberEntitlement.source, 'kofi'),
          eq(memberEntitlement.status, 'active'),
          gt(memberEntitlement.currentPeriodEnd, end),
        ),
      )
      .orderBy(asc(memberEntitlement.currentPeriodEnd))
    // Se van los días que le quedaban, no los ya usados: lo que se pagó después conserva los suyos.
    const unused = Math.min(daysOf(revoked.ref) * DAY_MS, end.getTime() - now.getTime())
    // Solo los que se sumaron a este, uno tras otro. Uno que se sumó a otro Premium no perdió nada.
    let previous = end
    for (const next of later) {
      if (next.end?.getTime() !== supportEnd(previous, now, daysOf(next.ref)).getTime()) break
      await tx
        .update(memberEntitlement)
        .set({
          currentPeriodEnd: new Date(next.end.getTime() - unused),
          updatedAt: now,
        })
        .where(eq(memberEntitlement.id, next.id))
      previous = next.end
    }
  })
}

/**
 * El final de un día de calendario («2027-01-15») en Colombia (UTC-5, sin horario de
 * verano): el último milisegundo de ese día allí. `null` si no es un día real.
 */
export function endOfDayInColombia(day: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day)
  if (!match) return null
  const [year, month, date] = [Number(match[1]), Number(match[2]), Number(match[3])]
  // El 31 de febrero no existe: ida y vuelta por el calendario, que no redondea.
  const check = new Date(Date.UTC(year, month - 1, date))
  if (check.getUTCMonth() !== month - 1 || check.getUTCDate() !== date) return null
  return new Date(`${day}T23:59:59.999-05:00`)
}
