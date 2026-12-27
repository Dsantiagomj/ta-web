// Qué documentos llevan una imagen dentro de un texto (Lexical): un nodo de imagen o la portada
// de un bloque de vídeo, a cualquier nivel. Payload no lo sabe consultar: no recorre un árbol
// entero, y en un campo de bloques solo mira el primer bloque que tiene el campo. Así que se
// pregunta a la base, por todas las columnas de texto, también las que se añadan.
import { sql, type PostgresAdapter } from '@payloadcms/db-postgres'
import type { PayloadRequest } from 'payload'

type Db = Pick<PostgresAdapter['drizzle'], 'execute'>

export interface TextImageUse {
  /** La tabla del documento: `quest_guides`. */
  table: string
  id: number
  /** Si está en su último borrador o versión, y no en su propia fila. */
  latest: boolean
}

/** La tabla de una colección o de un global. */
export const tableOf = (slug: string) => slug.replaceAll('-', '_')

interface TextColumn {
  column: string
  /** De la tabla del texto a la del documento. `parent` es la columna que lleva a la siguiente. */
  chain: { table: string; parent: string | null }[]
}

/**
 * Las columnas con textos del editor y el camino hasta su documento: el texto de un bloque
 * cuelga del bloque, y este, de la guía o de una de sus versiones. Todos los textos se traducen,
 * así que están en tablas `_locales`; las demás columnas jsonb guardan otras cosas.
 */
async function textColumns(db: Db): Promise<TextColumn[]> {
  const [{ rows: columns }, { rows: parents }] = [
    await db.execute<{ table: string; column: string }>(sql`
      select table_name as "table", column_name as "column" from information_schema.columns
      where table_schema = current_schema() and data_type = 'jsonb'
        and right(table_name, 8) = '_locales'`),
    await db.execute<{ table: string; column: string; parent: string }>(sql`
      select t.relname as "table", a.attname as "column", p.relname as parent
      from pg_constraint c
      join pg_class t on t.oid = c.conrelid
      join pg_class p on p.oid = c.confrelid
      join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
      where c.contype = 'f' and c.conrelid <> c.confrelid
        and t.relnamespace = current_schema()::regnamespace
        and (a.attname = '_parent_id' or (a.attname = 'parent_id' and right(t.relname, 2) = '_v'))`),
  ]
  const up = new Map(parents.map((row) => [row.table, row]))
  return columns.map(({ table, column }) => {
    const chain: TextColumn['chain'] = []
    for (let next: string | undefined = table; next; next = up.get(next)?.parent) {
      chain.push({ table: next, parent: up.get(next)?.column ?? null })
    }
    return { column, chain }
  })
}

/** Las tablas de los documentos y globales que tienen algún texto. */
export async function textRoots(db: Db): Promise<string[]> {
  return [...new Set((await textColumns(db)).map(({ chain }) => chain.at(-1)!.table))]
}

/** La conexión de la operación en curso, para no pedir otra mientras su transacción sigue abierta. */
async function connection({ payload, transactionID }: PayloadRequest): Promise<Db> {
  const db = payload.db as unknown as PostgresAdapter
  const session = transactionID ? db.sessions[String(await transactionID)] : undefined
  return session ? (session.db as unknown as Db) : db.drizzle
}

/** Los documentos y globales con la imagen dentro de un texto, publicado o en su última versión. */
export async function textImageUses(
  id: number | string,
  req: PayloadRequest,
): Promise<TextImageUse[]> {
  const db = await connection(req)
  const columns = await textColumns(db)
  if (columns.length === 0) throw new Error('No se encontraron los textos que pueden usar Media')
  const image = JSON.stringify({ id: Number(id) })
  const path =
    '$.** ? ((@.type == "upload" && @.relationTo == "media" && (@.value == $id || @.value.id == $id)) || @.poster == $id || @.poster.id == $id)'
  const queries = columns.map(({ column, chain }) => {
    const alias = (index: number) => sql.identifier(`t${index}`)
    const root = chain.length - 1
    const joins = chain.slice(1).map(
      ({ table }, index) => sql`
        join ${sql.identifier(table)} ${alias(index + 1)}
          on ${alias(index + 1)}.id = ${alias(index)}.${sql.identifier(chain[index]!.parent!)}`,
    )
    // La fila anterior a la del documento es su versión, si el texto es de una.
    const versioned = chain[root - 1]!.parent === 'parent_id'
    return sql`
      select ${chain[root]!.table}::text as "table", ${alias(root)}.id::int as id,
        ${versioned}::boolean as latest
      from ${sql.identifier(chain[0]!.table)} ${alias(0)} ${sql.join(joins, sql` `)}
      where jsonb_path_exists(${alias(0)}.${sql.identifier(column)}, ${path}::jsonpath, ${image}::jsonb)
        ${versioned ? sql`and ${alias(root - 1)}.latest` : sql``}`
  })
  const { rows } = await db.execute<TextImageUse & Record<string, unknown>>(
    sql.join(queries, sql` union `),
  )
  return rows
}
