import { PgDialect } from '@payloadcms/db-postgres/drizzle/pg-core'
import type { SQL } from '@payloadcms/db-postgres/drizzle'
import { describe, expect, it } from 'vitest'

import { MEMBER_PROGRESS_KINDS } from '@/lib/members/schema'

import { migrations } from '../../src/migrations'

// La migración de las cuentas de miembros solo toca tablas `member*`: las de Payload
// quedan igual al aplicarla y al revertirla.
const dialect = new PgDialect()

async function statementsOf(step: 'up' | 'down', name: string): Promise<string> {
  const migration = migrations.find((entry) => entry.name === name)
  if (!migration) throw new Error(`No existe la migración ${name}`)
  const executed: string[] = []
  const db = {
    execute: async (query: SQL) => {
      executed.push(dialect.sqlToQuery(query).sql)
    },
  }
  await migration[step]({ db, payload: {}, req: {} } as never)
  return executed.join('\n')
}

function tablesTouched(statements: string): string[] {
  const pattern =
    /\b(?:CREATE TABLE(?: IF NOT EXISTS)?|ALTER TABLE|DROP TABLE(?: IF EXISTS)?|REFERENCES|ON)\s+(?:"public"\.)?"([^"]+)"/gi
  return [...statements.matchAll(pattern)].map((match) => match[1]!)
}

// Toda migración de miembros (`<fecha>_member_*`) se comprueba igual.
const MEMBER_MIGRATIONS = migrations.filter((entry) => entry.name.includes('_member_'))

function migrationNamed(suffix: string) {
  const migration = MEMBER_MIGRATIONS.find((entry) => entry.name.endsWith(`_${suffix}`))
  if (!migration) throw new Error(`No existe la migración *_${suffix}`)
  return migration
}

describe.each([
  ['member_accounts', ['member', 'member_session', 'member_account', 'member_verification']],
  ['member_rate_limit', ['member_rate_limit']],
  ['member_profiles', ['member_profile', 'member_progress']],
  ['member_entitlements', ['member_entitlement']],
] as const)('migración %s', (suffix, created) => {
  it.each(['up', 'down'] as const)('%s solo toca tablas member*', async (step) => {
    const tables = tablesTouched(await statementsOf(step, migrationNamed(suffix).name))

    expect(tables.length).toBeGreaterThan(0)
    expect(tables.filter((table) => !table.startsWith('member'))).toEqual([])
  })

  it('up crea sus tablas y down las borra', async () => {
    const name = migrationNamed(suffix).name
    const up = await statementsOf('up', name)
    const down = await statementsOf('down', name)
    for (const table of created) {
      expect(up).toMatch(new RegExp(`CREATE TABLE[^;]*"${table}"`))
      expect(down).toMatch(new RegExp(`DROP TABLE[^;]*"${table}"`))
    }
  })
})

// Un tipo nuevo sin su migración no falla al compilar: falla al guardar, en producción.
it('las migraciones dejan en la base todos los tipos de progreso del esquema', async () => {
  const kinds: string[] = []
  for (const { name } of MEMBER_MIGRATIONS) {
    const up = await statementsOf('up', name)
    const created = /CREATE TYPE [^;]*"member_progress_kind" AS ENUM\(([^)]*)\)/.exec(up)
    const added = up.matchAll(
      /ALTER TYPE [^;]*"member_progress_kind" ADD VALUE (?:IF NOT EXISTS )?'([^']+)'/g,
    )
    if (created) kinds.push(...created[1]!.split(',').map((kind) => kind.trim().slice(1, -1)))
    kinds.push(...[...added].map((match) => match[1]!))
  }
  expect(kinds).toEqual([...MEMBER_PROGRESS_KINDS])
})

// Bajar no borra lo del planificador de nadie: la web de antes salta esas filas, y el navegador no
// vuelve a subir lo que ya dio por guardado. Subir otra vez encuentra el tipo puesto.
it('volver atrás en el tipo del planificador no toca la base, y subir otra vez no falla', async () => {
  const { name } = migrationNamed('member_planner_kind')
  expect(await statementsOf('down', name)).toBe('')
  expect(await statementsOf('up', name)).toContain("ADD VALUE IF NOT EXISTS 'planner'")
})
