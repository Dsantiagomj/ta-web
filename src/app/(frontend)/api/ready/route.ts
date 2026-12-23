// GET /api/ready: si la app llega a la base (src/lib/deploy/readiness.ts). Es una ruta propia, y no
// un endpoint de Payload, para poder responder 503 también cuando Payload no se inicia porque la
// base ya estaba caída al arrancar: como endpoint daba un 500 de Payload.
import type { PostgresAdapter } from '@payloadcms/db-postgres'
import config from '@payload-config'
import { getPayload } from 'payload'

import { deployedInfo } from '@/lib/deploy/liveness'
import { READY_TIMEOUT_MS, checkReady, notReady, pingPool } from '@/lib/deploy/readiness'

export const dynamic = 'force-dynamic'

export async function GET(): Promise<Response> {
  // Fuera del plazo de la comprobación: el primer arranque de Payload puede tardar más.
  let pool: PostgresAdapter['pool']
  try {
    const { db } = await getPayload({ config })
    // Payload tipa db como el adaptador genérico; en esta app siempre es el de Postgres.
    pool = (db as unknown as PostgresAdapter).pool
  } catch (error) {
    console.error('/api/ready: Payload no se ha podido iniciar:', error)
    return notReady()
  }
  return checkReady({
    ...deployedInfo(process.env),
    pingDatabase: () => pingPool(pool, READY_TIMEOUT_MS),
  })
}
