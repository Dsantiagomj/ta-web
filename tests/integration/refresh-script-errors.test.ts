import { spawn } from 'node:child_process'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { gunzipSync } from 'node:zlib'

import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'

// El script de la tarea semanal, corrido como en Railway y contra un Sentry falso: falle donde
// falle, llega un aviso y solo uno.
interface Report {
  tags?: { script?: string }
  exception?: { values: { value?: string }[] }
}

let sentry: Server
let reports: Report[] = []

beforeAll(async () => {
  sentry = createServer((request, response) => {
    const chunks: Buffer[] = []
    request.on('data', (chunk: Buffer) => chunks.push(chunk))
    request.on('end', () => {
      const raw = Buffer.concat(chunks)
      const body = request.headers['content-encoding'] === 'gzip' ? gunzipSync(raw) : raw
      for (const line of body.toString('utf8').split('\n')) {
        if (!line) continue
        const item = JSON.parse(line) as Report
        if (item.exception) reports.push(item)
      }
      response.end('{}')
    })
  })
  await new Promise<void>((resolve) => sentry.listen(0, '127.0.0.1', resolve))
})

beforeEach(() => {
  reports = []
})

afterAll(() => new Promise((resolve) => sentry.close(resolve)))

function refresh(env: Record<string, string>): Promise<number | null> {
  const { port } = sentry.address() as AddressInfo
  const child = spawn('pnpm', ['data:refresh', '--schedule'], {
    stdio: 'ignore',
    env: {
      ...process.env,
      SENTRY_DSN: `http://clave@127.0.0.1:${port}/1`,
      RAILWAY_ENVIRONMENT_NAME: 'production',
      NEXT_PUBLIC_SITE_URL: 'http://localhost:3000',
      // Nadie escucha ahí: el refresco nunca llega a DofusDB.
      DATABASE_URL: 'postgres://nadie:nadie@127.0.0.1:1/nada',
      ...env,
    },
  })
  return new Promise((resolve, reject) => {
    child.on('error', reject)
    child.on('close', resolve)
  })
}

it('un fallo antes de arrancar Payload llega a Sentry', async () => {
  expect(await refresh({ DOFUSDB_WRITE_CONCURRENCY: 'ocho' })).toBe(1)
  expect(reports).toHaveLength(1)
  expect(reports[0]?.tags).toEqual({ script: 'data:refresh' })
  expect(reports[0]?.exception?.values[0]?.value).toContain('DOFUSDB_WRITE_CONCURRENCY')
}, 60_000)

it('sin base, llega un solo aviso con la causa', async () => {
  expect(await refresh({})).toBe(1)
  expect(reports).toHaveLength(1)
  expect(reports[0]?.exception?.values[0]?.value).toContain('ECONNREFUSED')
}, 60_000)
