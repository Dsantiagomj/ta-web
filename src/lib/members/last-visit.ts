// La última visita de cada miembro, como la cuentan «Cuentas de la web» y «Cuentas por
// dispositivo»: la última vez que usó su sesión (se renueva con el uso, como mucho una vez al día)
// o que se vio uno de sus navegadores, que queda aunque la sesión caduque y se borre.
import { sql } from '@payloadcms/db-postgres/drizzle'
import type { getPayload } from 'payload'

import { memberDevice, memberSession } from './schema'

type Drizzle = Awaited<ReturnType<typeof getPayload>>['db']['drizzle']

/** Las subconsultas para unir por `memberId`, y `at`, la última visita: `null` sin rastro. */
export function lastVisits(db: Drizzle) {
  const sessions = db
    .select({
      memberId: memberSession.userId,
      at: sql`max(${memberSession.updatedAt})`.as('session_at'),
    })
    .from(memberSession)
    .groupBy(memberSession.userId)
    .as('sessions')
  const devices = db
    .select({
      memberId: memberDevice.memberId,
      at: sql`max(${memberDevice.lastSeenAt})`.as('device_at'),
    })
    .from(memberDevice)
    .groupBy(memberDevice.memberId)
    .as('devices')
  // `greatest` no cuenta los nulos: con un solo rastro, vale ese.
  const at = sql<string | null>`greatest(${sessions.at}, ${devices.at})`
  return { sessions, devices, at }
}
