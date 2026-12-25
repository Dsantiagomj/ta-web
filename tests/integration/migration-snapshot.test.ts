import { readFileSync } from 'node:fs'
import path from 'node:path'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { Payload } from 'payload'

import { MIGRATIONS_DIR, migrationSnapshots } from '../../scripts/migration-snapshots'
import { startPayload } from './payload'

/** Lo que el adaptador de Payload usa de Drizzle Kit para crear migraciones. */
type DrizzleAdapter = {
  schema: Record<string, unknown>
  requireDrizzleKit: () => {
    generateDrizzleJson: (schema: Record<string, unknown>) => Promise<object> | object
    generateMigration: (before: object, after: object) => Promise<string[]>
  }
}

let payload: Payload

beforeAll(async () => {
  payload = await startPayload()
})

afterAll(async () => {
  await payload.destroy()
})

// Solo se guarda la foto más nueva del esquema: si no coincide con el esquema del código, la
// siguiente migración saldría con cambios de más o de menos. Es el mismo cálculo que hace
// `payload migrate:create`.
describe('foto del esquema de las migraciones', () => {
  it('coincide con el esquema: una migración nueva saldría vacía', async () => {
    const { schema, requireDrizzleKit } = payload.db as unknown as DrizzleAdapter
    const { generateDrizzleJson, generateMigration } = requireDrizzleKit()
    const file = path.join(MIGRATIONS_DIR, migrationSnapshots().at(-1)!)
    const snapshot = JSON.parse(readFileSync(file, 'utf8')) as object

    expect(await generateMigration(snapshot, await generateDrizzleJson(schema))).toEqual([])
  })
})
