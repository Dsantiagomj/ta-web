// El informe de dispositivos del panel (/admin/dispositivos): los navegadores desde los que se
// registraron o entraron dos o más miembros (devices.ts), con sus cuentas, y el bloqueo de una
// cuenta. Como grants.ts, cada función vuelve a comprobar que quien llama es administrador del
// panel; solo las llaman la vista y sus acciones de servidor. Un HMAC no dice nada a nadie: el
// panel enseña sus 8 primeros caracteres para poder nombrar un navegador, y nada más.
import { desc, eq, inArray, sql } from '@payloadcms/db-postgres/drizzle'
import type { getPayload } from 'payload'

import { isAdminUser } from '@/collections/editorial-access'

import { lockMemberComments } from '../comments/store'
import { endMember } from '../live/hub'
import { cancelTrades } from '../trades/cancel'
import { GrantError, type GrantActor } from './grants'
import { lastVisits } from './last-visit'
import { holdMember, retryDeadlocks } from './locks'
import { member, memberBlock, memberDevice, memberSession } from './schema'

type Drizzle = Awaited<ReturnType<typeof getPayload>>['db']['drizzle']

/** Cuántos navegadores enseña el informe. */
export const REPORT_LIMIT = 50
/** Desde cuántas cuentas un navegador sale en el informe. */
export const SHARED_FROM = 2

export type DeviceMember = {
  id: string
  name: string
  email: string
  memberSince: Date
  /** Si la cuenta se registró desde este navegador (y no solo entró). */
  signedUpHere: boolean
  /** La última vez que se vio este navegador con esta cuenta. */
  lastSeenAt: Date
  /** La última visita de la cuenta, desde este navegador o desde otro (last-visit.ts). */
  lastVisitAt: Date
  blocked: boolean
}

export type SharedDevice = {
  deviceHash: string
  /** Los 8 primeros caracteres del HMAC: para nombrar el navegador en el panel. */
  label: string
  lastSeenAt: Date
  members: DeviceMember[]
}

function requireAdmin(actor: GrantActor): void {
  if (!isAdminUser(actor)) throw new GrantError('forbidden', 'Solo un administrador puede.')
}

/** Los navegadores con dos o más cuentas, primero los que más tienen y los más recientes. */
export async function sharedDevices(db: Drizzle, actor: GrantActor): Promise<SharedDevice[]> {
  requireAdmin(actor)
  const members = sql<number>`count(*)::int`
  const lastSeen = sql<Date>`max(${memberDevice.lastSeenAt})`
  const devices = await db
    .select({ deviceHash: memberDevice.deviceHash, members, lastSeen })
    .from(memberDevice)
    .groupBy(memberDevice.deviceHash)
    .having(sql`count(*) >= ${SHARED_FROM}`)
    .orderBy(desc(members), desc(lastSeen))
    .limit(REPORT_LIMIT)
  if (devices.length === 0) return []

  const { sessions, devices: visits, at: lastVisit } = lastVisits(db)
  const rows = await db
    .select({
      deviceHash: memberDevice.deviceHash,
      id: member.id,
      name: member.name,
      email: member.email,
      memberSince: member.createdAt,
      signedUpHere: memberDevice.signedUp,
      lastSeenAt: memberDevice.lastSeenAt,
      lastVisitAt: lastVisit,
      blockedAt: memberBlock.createdAt,
    })
    .from(memberDevice)
    .innerJoin(member, eq(member.id, memberDevice.memberId))
    .leftJoin(memberBlock, eq(memberBlock.memberId, member.id))
    .leftJoin(sessions, eq(sessions.memberId, member.id))
    .leftJoin(visits, eq(visits.memberId, member.id))
    .where(
      inArray(
        memberDevice.deviceHash,
        devices.map((device) => device.deviceHash),
      ),
    )
    .orderBy(desc(memberDevice.lastSeenAt))

  return devices.map((device) => ({
    deviceHash: device.deviceHash,
    label: device.deviceHash.slice(0, 8),
    lastSeenAt: new Date(device.lastSeen),
    members: rows
      .filter((row) => row.deviceHash === device.deviceHash)
      .map(({ deviceHash: _hash, blockedAt, lastVisitAt, ...row }) => ({
        ...row,
        // Con una fila en member_device, la última visita nunca es nula.
        lastVisitAt: new Date(lastVisitAt ?? row.lastSeenAt),
        blocked: blockedAt !== null,
      })),
  }))
}

async function requireMember(db: Drizzle, memberId: string): Promise<void> {
  const [found] = await db.select({ id: member.id }).from(member).where(eq(member.id, memberId))
  if (!found) throw new GrantError('not_found', 'Ese miembro no existe.')
}

/**
 * Bloquea una cuenta: no abre más sesiones (auth.ts, `session.create.before`) y las que tenía
 * se cierran ya (la caché de la cookie las deja vivir 5 minutos como mucho). Sus intercambios de
 * almas en marcha se cancelan: nadie espera a quien ya no puede entrar. Repetirlo no hace nada nuevo. `blocked_by` es el id del usuario del panel.
 */
export async function blockMember(
  db: Drizzle,
  actor: GrantActor,
  { memberId }: { memberId: string },
): Promise<void> {
  requireAdmin(actor)
  await requireMember(db, memberId)
  const id = (actor as { id?: unknown } | null | undefined)?.id
  const by = id == null ? null : String(id)
  // Sus intercambios se cruzan con el borrado de la cuenta de la otra persona.
  await retryDeadlocks(() =>
    db.transaction(async (tx) => {
      if (!(await holdMember(tx, memberId))) return
      // Su turno: una oferta suya a medias termina antes, y se cancela, o encuentra el bloqueo.
      await lockMemberComments(tx, memberId)
      await tx.insert(memberBlock).values({ memberId, blockedBy: by }).onConflictDoNothing()
      await tx.delete(memberSession).where(eq(memberSession.userId, memberId))
      await cancelTrades(tx, memberId, Date.now())
    }),
  )
  endMember(memberId)
}

export async function unblockMember(
  db: Drizzle,
  actor: GrantActor,
  { memberId }: { memberId: string },
): Promise<void> {
  requireAdmin(actor)
  await requireMember(db, memberId)
  await db.delete(memberBlock).where(eq(memberBlock.memberId, memberId))
}
