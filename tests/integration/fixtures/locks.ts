import { sql } from '@payloadcms/db-postgres/drizzle'
import type { Payload } from 'payload'

export type Tx = Parameters<Parameters<Payload['db']['drizzle']['transaction']>[0]>[0]

/**
 * Espera a que otra transacción se quede esperando a la de `tx`; con `depth` 2, a que además una
 * tercera espere a esa. Mira quién bloquea a quién, así que las esperas de otras pruebas no cuentan.
 */
export async function untilSomeoneWaits(tx: Tx, depth: 1 | 2 = 1): Promise<void> {
  const behind = sql`select pid from pg_locks
    where not granted and pg_backend_pid() = any(pg_blocking_pids(pid))`
  for (let i = 0; i < 200; i++) {
    const found = await tx.execute(
      depth === 1
        ? behind
        : sql`select 1 from pg_locks where not granted
            and pg_blocking_pids(pid) && array(${behind}) and pid <> all(array(${behind}))`,
    )
    if (found.rows.length > 0) return
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
  throw new Error('Nadie llegó a esperar')
}
