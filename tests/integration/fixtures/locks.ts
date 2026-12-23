import { sql } from '@payloadcms/db-postgres/drizzle'
import type { Payload } from 'payload'
import { expect, vi } from 'vitest'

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

/**
 * Lanza varios registros y retiene los inserts en `member` hasta que cada uno esté esperando ahí o
 * ya haya respondido: así todos hicieron antes sus comprobaciones, sin ver la cuenta de los demás.
 */
export async function holdingMemberInserts<T>(
  payload: Payload,
  start: () => Promise<T>[],
): Promise<T[]> {
  const started = await payload.db.drizzle.transaction(async (tx) => {
    await tx.execute(sql`LOCK TABLE member IN SHARE MODE`)
    let answered = 0
    const requests = start().map((request) => request.finally(() => (answered += 1)))
    await vi.waitFor(
      async () => {
        const waiting = await tx.execute(sql`
          SELECT count(*)::int AS n FROM pg_locks
          WHERE relation = 'member'::regclass AND NOT granted`)
        expect((waiting.rows[0] as { n: number }).n + answered).toBe(requests.length)
      },
      { timeout: 5_000, interval: 20 },
    )
    // En un objeto: devolver las promesas haría esperarlas con los inserts aún retenidos.
    return { requests }
  })
  return Promise.all(started.requests)
}

type Query = (...args: unknown[]) => Promise<unknown>

/**
 * Lanza `start` y, en cuanto toma su cerrojo y hace la primera lectura con él, espera a `meanwhile`
 * antes de seguir: lo que cambie ahí queda entre esa lectura y la siguiente.
 */
export async function pausingAfterFirstRead<T>(
  payload: Payload,
  start: () => Promise<T>,
  meanwhile: () => Promise<unknown>,
): Promise<T> {
  const client = await payload.db.pool.connect()
  const proto = Object.getPrototypeOf(client) as { query: Query }
  client.release()
  const query = proto.query
  // La primera conexión que toma un cerrojo.
  const holder: unknown[] = []
  let paused = false
  const spy = vi.spyOn(proto, 'query').mockImplementation(function (this: unknown, ...args) {
    const result = query.apply(this, args)
    const text = (args[0] as { text?: string } | undefined)?.text ?? String(args[0])
    if (holder.length === 0 && text.includes('pg_advisory_xact_lock')) holder.push(this)
    else if (!paused && holder[0] === this) {
      paused = true
      return result.then(async (rows) => {
        await meanwhile()
        return rows
      })
    }
    return result
  })
  try {
    const done = await start()
    expect(paused).toBe(true)
    return done
  } finally {
    spy.mockRestore()
  }
}
