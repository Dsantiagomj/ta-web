// El cuerpo de una página suelta en Postgres, publicada (`pages`) o en una versión (`_pages_v`).
// Con SQL y las columnas por su nombre, nunca con la API de Payload: esa lee el esquema de hoy, y
// una migración tiene que seguir corriendo cuando otra posterior añada columnas.
import { type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

import type { Body, TableRow } from './plan'

export type Db = Pick<MigrateUpArgs['db'], 'execute'>
export type Store = 'pages' | '_pages_v'

/** El idioma del sitio cuando se escribió esta migración: el único. */
const LOCALE = sql.raw(`'es'`)
/** Los bloques que las páginas legales no llevan: con uno, la página no es la esperada. */
const OTHER_BLOCKS = ['image', 'video', 'callout', 'fight', 'step']

const block = (store: Store, name: string) => sql.raw(`"${store}_blocks_${name}"`)
/** El identificador del bloque: en las versiones va aparte, porque su id es un número. */
const uuid = (store: Store) => sql.raw(store === 'pages' ? 'b."id"' : 'b."_uuid"')

async function query<Row>(db: Db, statement: ReturnType<typeof sql>): Promise<Row[]> {
  return (await db.execute(statement)).rows as Row[]
}

/** El cuerpo de la página, o null si lleva un bloque que no es de texto ni una tabla. */
export async function readBody(db: Db, store: Store, page: number): Promise<Body | null> {
  for (const name of OTHER_BLOCKS) {
    const found = await query(
      db,
      sql`SELECT 1 FROM ${block(store, name)} WHERE "_parent_id" = ${page} LIMIT 1`,
    )
    if (found.length > 0) return null
  }

  const texts = await query<Omit<Extract<Body[number], { kind: 'richText' }>, 'kind'>>(
    db,
    sql`SELECT b."id", ${uuid(store)} AS "uuid", b."_order" AS "order", b."block_name" AS "name", l."content"
      FROM ${block(store, 'rich_text')} b
      LEFT JOIN ${block(store, 'rich_text_locales')} l
        ON l."_parent_id" = b."id" AND l."_locale" = ${LOCALE}
      WHERE b."_parent_id" = ${page}`,
  )
  const tables = await query<
    Omit<Extract<Body[number], { kind: 'table' }>, 'kind' | 'columns' | 'rows'>
  >(
    db,
    sql`SELECT b."id", ${uuid(store)} AS "uuid", b."_order" AS "order", b."block_name" AS "name",
        b."row_headers" AS "rowHeaders", l."title"
      FROM ${block(store, 'table')} b
      LEFT JOIN ${block(store, 'table_locales')} l
        ON l."_parent_id" = b."id" AND l."_locale" = ${LOCALE}
      WHERE b."_parent_id" = ${page}`,
  )

  const body: Body = texts.map((text) => ({ kind: 'richText', ...text }))
  for (const table of tables) {
    const columns = await query<{ uuid: string; header: string | null; align: string | null }>(
      db,
      sql`SELECT ${uuid(store)} AS "uuid", l."header", b."align"::text AS "align"
        FROM ${block(store, 'table_columns')} b
        LEFT JOIN ${block(store, 'table_columns_locales')} l
          ON l."_parent_id" = b."id" AND l."_locale" = ${LOCALE}
        WHERE b."_parent_id" = ${table.id} ORDER BY b."_order"`,
    )
    const cells = await query<{
      row: string | number
      rowUuid: string
      uuid: string | null
      text: string | null
    }>(
      db,
      sql`SELECT r."id" AS "row", ${sql.raw(store === 'pages' ? 'r."id"' : 'r."_uuid"')} AS "rowUuid",
          ${uuid(store)} AS "uuid", l."text"
        FROM ${block(store, 'table_rows')} r
        LEFT JOIN ${block(store, 'table_rows_cells')} b ON b."_parent_id" = r."id"
        LEFT JOIN ${block(store, 'table_rows_cells_locales')} l
          ON l."_parent_id" = b."id" AND l."_locale" = ${LOCALE}
        WHERE r."_parent_id" = ${table.id} ORDER BY r."_order", b."_order"`,
    )
    const rows = new Map<string | number, TableRow>()
    for (const cell of cells) {
      const row = rows.get(cell.row) ?? { uuid: cell.rowUuid, cells: [] }
      if (cell.uuid !== null) row.cells.push({ uuid: cell.uuid, text: cell.text })
      rows.set(cell.row, row)
    }
    body.push({ kind: 'table', ...table, columns, rows: [...rows.values()] })
  }
  return body.sort((a, b) => a.order - b.order)
}

/** Inserta una fila de un bloque y devuelve su id: el suyo en la página, uno nuevo en la versión. */
async function insert(
  db: Db,
  store: Store,
  name: string,
  id: string | null,
  values: Record<string, unknown>,
): Promise<string | number> {
  const columns = { ...values, [store === 'pages' ? 'id' : '_uuid']: id }
  const names = sql.raw(
    Object.keys(columns)
      .map((column) => `"${column}"`)
      .join(', '),
  )
  const list = sql.join(
    Object.values(columns).map((value) => sql`${value}`),
    sql`, `,
  )
  const [row] = await query<{ id: string | number }>(
    db,
    sql`INSERT INTO ${block(store, name)} (${names}) VALUES (${list}) RETURNING "id"`,
  )
  return row!.id
}

async function insertRows(db: Db, store: Store, table: string | number, rows: TableRow[]) {
  for (const [index, row] of rows.entries()) {
    const parent = await insert(db, store, 'table_rows', row.uuid, {
      _order: index + 1,
      _parent_id: table,
    })
    for (const [position, cell] of row.cells.entries()) {
      const id = await insert(db, store, 'table_rows_cells', cell.uuid, {
        _order: position + 1,
        _parent_id: parent,
      })
      await db.execute(sql`INSERT INTO ${block(store, 'table_rows_cells_locales')}
        ("text", "_locale", "_parent_id") VALUES (${cell.text}, ${LOCALE}, ${id})`)
    }
  }
}

/** Escribe un cuerpo nuevo sobre el que hay: el texto y las filas; lo demás no cambia. */
export async function updateBody(db: Db, store: Store, body: Body): Promise<void> {
  for (const entry of body) {
    if (entry.kind === 'richText') {
      await db.execute(sql`UPDATE ${block(store, 'rich_text_locales')}
        SET "content" = ${JSON.stringify(entry.content)}::jsonb
        WHERE "_parent_id" = ${entry.id} AND "_locale" = ${LOCALE}
          AND "content" IS DISTINCT FROM ${JSON.stringify(entry.content)}::jsonb`)
    } else {
      // Las celdas y sus textos se van con su fila (ON DELETE CASCADE).
      await db.execute(
        sql`DELETE FROM ${block(store, 'table_rows')} WHERE "_parent_id" = ${entry.id}`,
      )
      await insertRows(db, store, entry.id, entry.rows)
    }
  }
}

/**
 * Guarda la fila publicada de `pages` como una versión del historial, con el cuerpo dado: lo que
 * hace Payload al publicar.
 */
export async function insertVersion(
  db: Db,
  page: number,
  body: Body,
  { at, latest }: { at: string; latest: boolean },
): Promise<void> {
  const [version] = await query<{ id: number }>(
    db,
    sql`INSERT INTO "_pages_v" ("parent_id", "version_parent_id", "version_legacy_href", "version_slug",
        "version_state", "version_import_snapshot", "version_content_updated_at", "version_updated_at",
        "version_created_at", "version__status", "created_at", "updated_at", "latest")
      SELECT "id", "parent_id", "legacy_href", "slug", "state"::text::"enum__pages_v_version_state",
        "import_snapshot", "content_updated_at", "updated_at", "created_at",
        "_status"::text::"enum__pages_v_version_status", ${at}, ${at}, ${latest}
      FROM "pages" WHERE "id" = ${page} RETURNING "id"`,
  )
  const id = version!.id
  await db.execute(sql`INSERT INTO "_pages_v_locales" ("version_title", "version_seo_meta_title",
      "version_seo_meta_description", "_locale", "_parent_id")
    SELECT "title", "seo_meta_title", "seo_meta_description", "_locale", ${id}
    FROM "pages_locales" WHERE "_parent_id" = ${page}`)
  for (const entry of body) {
    const place = {
      _order: entry.order,
      _parent_id: id,
      _path: 'version.body',
      block_name: entry.name,
    }
    if (entry.kind === 'richText') {
      const text = await insert(db, '_pages_v', 'rich_text', entry.uuid, place)
      await db.execute(sql`INSERT INTO "_pages_v_blocks_rich_text_locales"
        ("content", "_locale", "_parent_id")
        VALUES (${JSON.stringify(entry.content)}::jsonb, ${LOCALE}, ${text})`)
      continue
    }
    const table = await insert(db, '_pages_v', 'table', entry.uuid, {
      ...place,
      row_headers: entry.rowHeaders,
    })
    await db.execute(sql`INSERT INTO "_pages_v_blocks_table_locales" ("title", "_locale", "_parent_id")
      VALUES (${entry.title}, ${LOCALE}, ${table})`)
    for (const [index, column] of entry.columns.entries()) {
      const header = await insert(db, '_pages_v', 'table_columns', column.uuid, {
        _order: index + 1,
        _parent_id: table,
        align: column.align,
      })
      await db.execute(sql`INSERT INTO "_pages_v_blocks_table_columns_locales"
        ("header", "_locale", "_parent_id") VALUES (${column.header}, ${LOCALE}, ${header})`)
    }
    await insertRows(db, '_pages_v', table, entry.rows)
  }
}
