// Concesión manual de Premium desde el panel (ENT-2): buscar miembros, conceder con fecha de
// fin y revocar. Así tienen Premium los probadores de la beta sin pagos. Cada función vuelve
// a comprobar en el servidor que quien llama es administrador del panel: el botón escondido
// en la vista no protege nada. Los miembros no son una colección de Payload, así que esto no
// pasa por la API REST de Payload; solo lo llaman las acciones de servidor de la vista.
import { and, asc, eq, ilike, or } from '@payloadcms/db-postgres/drizzle'
import type { getPayload } from 'payload'

import { isAdminUser } from '@/collections/editorial-access'

import { isPremium, type EntitlementSource, type EntitlementStatus } from './entitlements'
import { member, memberEntitlement } from './schema'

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
/** Cuántos miembros devuelve una búsqueda. */
export const SEARCH_LIMIT = 20
/** Una búsqueda más corta que esto no devuelve nada: no se lista a todos los miembros. */
export const MIN_QUERY_LENGTH = 2

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function requireAdmin(actor: GrantActor): void {
  if (!isAdminUser(actor)) throw new GrantError('forbidden', 'Solo un administrador puede.')
}

export type MemberEntitlementView = {
  id: string
  source: EntitlementSource
  plan: string
  status: EntitlementStatus
  currentPeriodEnd: Date | null
  /** Si este derecho da acceso ahora. */
  active: boolean
}

export type MemberSummary = {
  id: string
  name: string
  email: string
  premium: boolean
  entitlements: MemberEntitlementView[]
}

/** Escapa `%`, `_` y `\` para que el texto buscado valga tal cual dentro de un LIKE. */
const likePattern = (text: string) => `%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`

/** Miembros cuyo correo o nombre contienen el texto, con sus derechos de Premium. */
export async function searchMembers(
  db: Drizzle,
  actor: GrantActor,
  { query, now = new Date() }: { query: string; now?: Date },
): Promise<MemberSummary[]> {
  requireAdmin(actor)
  const text = query.trim()
  if (text.length < MIN_QUERY_LENGTH) return []

  const pattern = likePattern(text)
  const members = await db
    .select({ id: member.id, name: member.name, email: member.email })
    .from(member)
    .where(or(ilike(member.email, pattern), ilike(member.name, pattern)))
    .orderBy(asc(member.email))
    .limit(SEARCH_LIMIT)

  return Promise.all(
    members.map(async (found) => {
      const rows = await db
        .select()
        .from(memberEntitlement)
        .where(eq(memberEntitlement.memberId, found.id))
        .orderBy(asc(memberEntitlement.createdAt))
      return {
        ...found,
        premium: isPremium(rows, now),
        entitlements: rows.map((row) => ({
          id: row.id,
          source: row.source,
          plan: row.plan,
          status: row.status,
          currentPeriodEnd: row.currentPeriodEnd,
          active: isPremium([row], now),
        })),
      }
    }),
  )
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
 * Quita una concesión manual al instante: la fila queda `revoked` (con su fin, para el
 * historial). Los derechos del proveedor de pagos los cambian solo sus avisos, no el panel.
 */
export async function revokeEntitlement(
  db: Drizzle,
  actor: GrantActor,
  { entitlementId, now = new Date() }: { entitlementId: string; now?: Date },
): Promise<void> {
  requireAdmin(actor)
  // Un id que no es un UUID haría fallar a Postgres: para quien pide, no existe.
  if (!UUID.test(entitlementId)) throw new GrantError('not_found', 'Ese derecho no existe.')
  const [row] = await db
    .select({ source: memberEntitlement.source })
    .from(memberEntitlement)
    .where(eq(memberEntitlement.id, entitlementId))
  if (!row) throw new GrantError('not_found', 'Ese derecho no existe.')
  if (row.source !== 'manual') {
    throw new GrantError('not_manual', 'Solo se revocan las concesiones manuales.')
  }

  await db
    .update(memberEntitlement)
    .set({ status: 'revoked', updatedAt: now })
    .where(and(eq(memberEntitlement.id, entitlementId), eq(memberEntitlement.source, 'manual')))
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
