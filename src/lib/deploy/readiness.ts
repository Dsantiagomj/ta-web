// Comprobación de que la app está lista (GET /api/ready): además de responder, llega a la base.
// Para los smoke tests tras un despliegue, para mirarla a mano y para el monitor de la base de
// producción, que nunca duerme. En dev nada periódico la llama: mantendría despierta su base.
// Pública: no lleva autenticación, así que nunca devuelve secretos, mensajes de error ni trazas.

export const READY_TIMEOUT_MS = 2000

type CheckReadyOptions = {
  pingDatabase: () => Promise<unknown>
  version: string
  commit: string
  timeoutMs?: number
}

// Una sola comprobación de la base a la vez: si se cuelga, los monitores que siguen
// preguntando esperan a la que ya está en marcha en vez de abrir más conexiones. Se
// comparte el resultado, no la Response: su cuerpo solo se puede leer una vez.
let inFlight: Promise<boolean> | undefined

export async function checkReady({
  pingDatabase,
  version,
  commit,
  timeoutMs = READY_TIMEOUT_MS,
}: CheckReadyOptions): Promise<Response> {
  inFlight ??= databaseIsUp(pingDatabase, timeoutMs).finally(() => {
    inFlight = undefined
  })
  if (!(await inFlight)) return notReady()
  return Response.json(
    { status: 'ok', db: 'ok', version, commit },
    { status: 200, headers: { 'Cache-Control': 'no-store' } },
  )
}

/** La base no contesta. El detalle del fallo se queda fuera: puede llevar la URL de la base. */
export function notReady(): Response {
  return Response.json(
    { status: 'error', db: 'error' },
    { status: 503, headers: { 'Cache-Control': 'no-store' } },
  )
}

async function databaseIsUp(pingDatabase: () => Promise<unknown>, timeoutMs: number) {
  try {
    await withTimeout(pingDatabase(), timeoutMs)
    return true
  } catch {
    return false
  }
}

type PoolClientLike = {
  query: (text: string) => Promise<unknown>
  release: (destroy?: boolean) => void
}
type PoolLike = { connect: () => Promise<PoolClientLike> }

/**
 * `select 1` con plazo en las dos puntas: Postgres corta la consulta con un
 * statement_timeout local a la transacción, y si aun así se pasa del plazo (o la conexión llega tarde), la
 * conexión se descarta en vez de volver al pool ocupada.
 */
export async function pingPool(pool: PoolLike, timeoutMs: number): Promise<void> {
  let timedOut = false
  const acquiring = pool.connect()
  let client: PoolClientLike
  try {
    client = await withTimeout(acquiring, timeoutMs, () => {
      timedOut = true
    })
  } catch (error) {
    // La conexión puede llegar después del plazo: se descarta al llegar.
    if (timedOut) acquiring.then((late) => late.release(true)).catch(() => {})
    throw error
  }
  let healthy = false
  try {
    await withTimeout(
      (async () => {
        // set local: el límite muere con la transacción y no se queda en la conexión
        await client.query('begin')
        await client.query(`set local statement_timeout = '${timeoutMs}ms'`)
        await client.query('select 1')
        await client.query('commit')
      })(),
      timeoutMs,
    )
    healthy = true
  } finally {
    // Una conexión que falló o se pasó del plazo no vuelve al pool.
    if (healthy) client.release()
    else client.release(true)
  }
}

async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  onTimeout?: () => void,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      onTimeout?.()
      reject(new Error('timeout'))
    }, timeoutMs)
  })
  try {
    return await Promise.race([promise, timeout])
  } finally {
    clearTimeout(timer)
  }
}
