// `pnpm media:old-icons` (scripts/old-game-images.ts): los iconos que vinieron de DofusDB hasta
// 2026-12 y que ya no usa nada, porque el refresco los cambió por los de dofusdude
// (game-images.ts). Borrarlos no se puede deshacer: cada uno espera a que el que lo sustituye
// lleve 30 días en Media, y el que use cualquier fila, también una versión antigua, se queda.
import { sql, type PostgresAdapter } from '@payloadcms/db-postgres'
import { APIError, type Payload } from 'payload'

import { mapWithConcurrency } from '../concurrency'
import { gameImageKey, oldGameImageKey, type GameImageKind } from './game-images'

const KINDS: GameImageKind[] = ['item', 'monster', 'achievement']
const WAIT_DAYS = 30
const DAY_MS = 24 * 60 * 60 * 1000
const CONCURRENCY = 4

export interface OldGameImages {
  /** Los que ya se pueden borrar. */
  ready: { id: number; filename: string }[]
  /** Sin uso, pero el que los sustituye no está en Media o lleva menos de 30 días. */
  waiting: number
  used: number
}

/** `public.items` como identificador: el esquema y la tabla, cada uno entre comillas. */
const tableName = (table: string) =>
  sql.join(
    table.split('.').map((part) => sql.identifier(part)),
    sql`.`,
  )

/** El principio de las claves de una clase de imagen, sin su número. */
const prefix = (key: typeof gameImageKey, kind: GameImageKind) => key(kind, 0).slice(0, -1)

export async function findOldGameImages(
  payload: Payload,
  { now = new Date() }: { now?: Date } = {},
): Promise<OldGameImages> {
  const { drizzle } = payload.db as unknown as PostgresAdapter
  type Column = { table: string; column: string }
  // Todas las columnas de la base que enlazan un archivo de Media, también las que se añadan.
  // Menos sus propias traducciones.
  const { rows: links } = await drizzle.execute<Column>(sql`
    select n.nspname || '.' || t.relname as "table", a.attname as "column"
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f' and c.confrelid = 'media'::regclass
      and c.conrelid <> 'media_locales'::regclass`)
  // Y las que guardan un texto: una imagen dentro de él es un nodo con su ID en `value`, y la
  // portada de un vídeo, un campo `poster`.
  const { rows: texts } = await drizzle.execute<Column>(sql`
    select c.table_schema || '.' || c.table_name as "table", c.column_name as "column"
    from information_schema.columns c
    join information_schema.tables t using (table_schema, table_name)
    where c.data_type = 'jsonb' and t.table_type = 'BASE TABLE'
      and c.table_schema not in ('pg_catalog', 'information_schema')`)
  if (links.length === 0 || texts.length === 0) {
    throw new Error('No se encontraron las columnas que usan Media: no se puede saber qué sobra')
  }
  const uses = [
    ...links.map(
      ({ table, column }) =>
        sql`select r.${sql.identifier(column)}::text as id from ${tableName(table)} r`,
    ),
    ...texts.map(
      ({ table, column }) =>
        sql`select jsonb_path_query(r.${sql.identifier(column)}, p) #>> '{}' from ${tableName(table)} r, paths`,
    ),
  ]
  const { rows } = await drizzle.execute<{
    id: number
    filename: string
    used: boolean
    replaced_at: string | null
  }>(sql`
    with paths as (
      select unnest(array['$.**.value', '$.**.value.id', '$.**.poster', '$.**.poster.id']::jsonpath[]) as p
    ), uses as (${sql.join(uses, sql` union `)})
    select m.id, m.filename, n.created_at as replaced_at,
      exists (select 1 from uses where uses.id = m.id::text) as used
    from (${sql.join(
      KINDS.map((kind) => {
        const old = prefix(oldGameImageKey, kind)
        return sql`
          select id, filename, ${prefix(gameImageKey, kind)} || substr(game_asset, ${old.length + 1}::int) as new_key
          from media where starts_with(game_asset, ${old})`
      }),
      sql` union all `,
    )}) m
    left join media n on n.game_asset = m.new_key
    order by m.id`)
  const unused = rows.filter((row) => !row.used)
  const ready = unused.filter(
    ({ replaced_at: at }) =>
      at !== null && new Date(at).getTime() + WAIT_DAYS * DAY_MS <= now.getTime(),
  )
  return {
    ready: ready.map(({ id, filename }) => ({ id, filename })),
    waiting: unused.length - ready.length,
    used: rows.length - unused.length,
  }
}

/**
 * Borra los que ya se pueden borrar, con sus archivos. Si Media se niega porque alguna página
 * usa uno (src/collections/delete-guard.ts), ese se queda; cualquier otro fallo lo para todo.
 */
export async function deleteOldGameImages(
  payload: Payload,
  ready: OldGameImages['ready'],
  log: (message: string) => void = () => {},
): Promise<{ deleted: number; kept: number }> {
  const result = { deleted: 0, kept: 0 }
  await mapWithConcurrency(ready, CONCURRENCY, async ({ id, filename }) => {
    try {
      await payload.delete({ collection: 'media', id, depth: 0, overrideAccess: true })
      result.deleted += 1
    } catch (error) {
      if (!(error instanceof APIError) || error.status !== 409) throw error
      result.kept += 1
      log(`${filename} se queda: ${error.message}`)
    }
  })
  return result
}
