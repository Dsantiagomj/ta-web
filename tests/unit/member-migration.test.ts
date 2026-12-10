import { PgDialect } from '@payloadcms/db-postgres/drizzle/pg-core'
import type { SQL } from '@payloadcms/db-postgres/drizzle'
import { describe, expect, it } from 'vitest'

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

const MEMBER_MIGRATION = migrations.find((entry) => entry.name.endsWith('_member_accounts'))

describe('migración de las cuentas de miembros', () => {
  it('existe', () => {
    expect(MEMBER_MIGRATION?.name).toBeDefined()
  })

  it.each(['up', 'down'] as const)('%s solo toca tablas member*', async (step) => {
    const statements = await statementsOf(step, MEMBER_MIGRATION!.name)
    const tables = tablesTouched(statements)

    expect(tables.length).toBeGreaterThan(0)
    expect(tables.filter((table) => !table.startsWith('member'))).toEqual([])
  })

  it('down borra las cuatro tablas', async () => {
    const statements = await statementsOf('down', MEMBER_MIGRATION!.name)
    for (const table of ['member', 'member_session', 'member_account', 'member_verification']) {
      expect(statements).toMatch(new RegExp(`DROP TABLE[^;]*"${table}"`))
    }
  })
})
