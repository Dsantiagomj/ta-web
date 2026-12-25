import assert from 'node:assert/strict'
import { sql, type PostgresAdapter } from '@payloadcms/db-postgres'
import {
  commitTransaction,
  createLocalReq,
  getPayload,
  initTransaction,
  killTransaction,
} from 'payload'
import config from '../../../src/payload.config'
import { faultInjectionRefusal } from '../env'
import { tinyPng } from '../payload'

// Lo corre database-disconnect.test.ts en su propio proceso: un error de Postgres sin manejador
// tumbaría el proceso entero, y eso es lo que onConnect evita en payload.config.ts.
const refusal = faultInjectionRefusal(process.env)
assert.ok(!refusal, refusal)
const payload = await getPayload({ config })
const adapter = payload.db as unknown as PostgresAdapter
const slug = 'prueba-desconexion'
const alt = 'Prueba de desconexión'
let failedPid = 0
let disconnect = true
payload.collections.media.config.hooks.beforeChange.push(async ({ req, data }) => {
  if (!disconnect || data.alt !== alt) return data
  disconnect = false
  const id = await req.transactionID
  assert.ok(id)
  const session = adapter.sessions[id]!
  const result = await session.db.execute(sql`select pg_backend_pid() as pid`)
  failedPid = Number(result.rows[0]!.pid)
  // No se escucha error aquí: queremos detectar el fallo real del cliente sin manejador.
  const client = (session.db as unknown as { session: { client: NodeJS.EventEmitter } }).session
    .client
  const ended = new Promise<void>((resolve) => client.once('end', resolve))
  await adapter.pool.query('select pg_terminate_backend($1)', [failedPid])
  await ended
  return data
})

/** Una guía y su imagen en una sola transacción: o se guardan las dos o ninguna. */
async function save() {
  const req = await createLocalReq({}, payload)
  await initTransaction(req)
  try {
    await payload.create({
      collection: 'quest-guides',
      data: { title: alt, slug },
      draft: true,
      req,
    })
    await payload.create({ collection: 'media', data: { alt }, file: tinyPng(), req })
    await commitTransaction(req)
  } catch (error) {
    await killTransaction(req)
    throw error
  }
}

const saved = async () => [
  (await payload.count({ collection: 'quest-guides', where: { slug: { equals: slug } } }))
    .totalDocs,
  (await payload.count({ collection: 'media', where: { alt: { equals: alt } } })).totalDocs,
]

async function cleanUp() {
  await payload.delete({ collection: 'quest-guides', where: { slug: { equals: slug } } })
  await payload.delete({ collection: 'media', where: { alt: { equals: alt } } })
}

try {
  await cleanUp()
  // Drizzle envuelve el fallo del cliente: el de la conexión va en `cause`.
  await assert.rejects(save(), (error: Error) =>
    /connection|queryable|terminat/i.test(String(error.cause)),
  )
  assert.notEqual(failedPid, 0)
  assert.deepEqual(Object.keys(adapter.sessions), [])
  assert.deepEqual(await saved(), [0, 0])
  await save()
  assert.deepEqual(await saved(), [1, 1])
  const { rows } = await adapter.pool.query(
    'select count(*)::int as n from pg_stat_activity where pid=$1',
    [failedPid],
  )
  assert.equal(rows[0].n, 0)
  console.log('RECOVERY_OK: transacción deshecha, conexión retirada, guía e imagen guardadas')
} finally {
  await cleanUp()
  await payload.destroy()
}
