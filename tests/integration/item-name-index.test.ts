import { sql, type PostgresAdapter } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import { beforeAll, describe, expect, it } from 'vitest'

import { itemIdsByNameKey } from '@/lib/game-data/name-key'

import { startPayload } from './payload'

// Buscar objetos por nombre lo contestan los índices, sin recorrer el catálogo. Postgres solo usa
// un índice de expresión si la consulta trae su misma expresión: si una de las dos cambia sin la
// otra, no falla nada y cada página vuelve a normalizar la tabla entera.

let payload: Payload

beforeAll(async () => {
  payload = await startPayload()
})

const db = () => (payload.db as unknown as PostgresAdapter).drizzle

describe('buscar objetos por nombre', () => {
  it('usa los índices de los dos nombres, el de DofusDB y el de Torre', async () => {
    const plan = await db().transaction(async (tx) => {
      // La base de pruebas tiene cuatro objetos: sin esto, recorrerlos sale más barato.
      await tx.execute(sql`SET LOCAL enable_seqscan = off`)
      // Y si Postgres acaba de analizarla vacía, recorrer entero otro índice le cuesta lo mismo.
      // Un mapa de bits solo sale de un índice que contesta la condición.
      await tx.execute(sql`SET LOCAL enable_indexscan = off`)
      await tx.execute(sql`SET LOCAL enable_indexonlyscan = off`)
      const { rows } = await tx.execute<{ 'QUERY PLAN': string }>(
        sql`EXPLAIN ${itemIdsByNameKey(['pixel de fraktal', 'pepita'])}`,
      )
      return rows.map((row) => row['QUERY PLAN']).join('\n')
    })
    expect(plan).toContain('items_locales_name_key_idx')
    expect(plan).toContain('items_locales_correction_name_key_idx')
    expect(plan).not.toContain('Seq Scan')
  })
})

describe('borrar un personaje o un monstruo', () => {
  // Postgres no pone índice a una clave foránea: sin él, cada borrado recorre la tabla que apunta.
  it.each([
    ['member_post', 'profile_id'],
    ['member_post_person', 'profile_id'],
    ['member_mute', 'profile_id'],
    ['member_progress_import', 'profile_id'],
    ['monsters_numbers', 'parent_id'],
  ])('%s.%s tiene un índice que empieza por ella', async (table, column) => {
    const { rows } = await db().execute(sql`
      SELECT 1 FROM pg_index i
      JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = i.indkey[0]
      WHERE i.indrelid = ${table}::regclass AND a.attname = ${column} AND i.indpred IS NULL
    `)
    expect(rows).not.toHaveLength(0)
  })
})
