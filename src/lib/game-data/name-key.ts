// La clave de un nombre del catálogo de DofusDB, en SQL: la misma que needKey da en JS
// (src/lib/guides/need-notes.ts). La usan la búsqueda de objetos por nombre (readNoteItems) y los
// índices de `items_locales` que la contestan. Postgres solo usa un índice de expresión si la
// consulta trae esa misma expresión con las mismas constantes: por eso está aquí una sola vez, y
// con las constantes escritas, no como parámetros. Si cambia, hace falta una migración con los
// índices nuevos; tests/integration/item-name-index.test.ts falla mientras no la haya.
import { sql } from '@payloadcms/db-postgres'
import type { SQL, SQLWrapper } from '@payloadcms/db-postgres/drizzle'
import { index, type AnyPgColumn } from '@payloadcms/db-postgres/drizzle/pg-core'

// Sin mayúsculas, tildes, puntuación ni espacios de más. translate quita las tildes (también de
// las mayúsculas, así lower no depende del locale de la base). La clase POSIX y no «\W»: en un
// template literal «\W» llega a Postgres como una «W». Lo que no es letra ni número pasa a un
// espacio, como en needKey (JS).
// Más el macrón y el caron que trae el catálogo («chafer Rōnin», «Dǒulì»).
const ACCENTED = 'ÁÀÄÂÉÈËÊÍÌÏÎÓÒÖÔÚÙÜÛÑÇáàäâéèëêíìïîóòöôúùüûñçŌōǑǒ'
const PLAIN = 'aaaaeeeeiiiioooouuuunc'.repeat(2) + 'oooo'

/** La clave de lo que guarda una columna. Son funciones inmutables, así que vale en un índice. */
export const nameKey = (column: SQLWrapper): SQL =>
  sql`lower(trim(regexp_replace(translate(${column}, ${sql.raw(`'${ACCENTED}'`)}, ${sql.raw(`'${PLAIN}'`)}), '[^[:alnum:]]+', ' ', 'g')))`

/**
 * Los IDs de los objetos que se llaman como alguna de estas claves (needKey), por su nombre de
 * DofusDB o por el que le dio Torre. Lo contestan los dos índices de withCatalogIndexes.
 */
export const itemIdsByNameKey = (keys: string[]) => sql`
    SELECT DISTINCT "_parent_id" AS "id" FROM "items_locales"
    WHERE ${nameKey(sql.identifier('name'))} IN ${keys}
      OR ${nameKey(sql.identifier('correction_name'))} IN ${keys}
  `

type Columns = Record<string, AnyPgColumn>
type Indexes = Record<string, ReturnType<ReturnType<typeof index>['on']>>
type SchemaLike = { tables: Record<string, unknown> }

interface SchemaInitArgs<Schema extends SchemaLike> {
  schema: Schema
  extendTable: (args: { table: never; extraConfig: (table: Columns) => Indexes }) => void
}

/**
 * Hook `afterSchemaInit` del adaptador de Postgres: los índices del catálogo que Payload no sabe
 * poner. En el esquema, el push de desarrollo y `pnpm migrate:create` los conocen y no proponen
 * borrarlos.
 */
export function withCatalogIndexes<Schema extends SchemaLike>({
  schema,
  extendTable,
}: SchemaInitArgs<Schema>): Schema {
  extendTable({
    table: schema.tables.items_locales as never,
    extraConfig: (table) => ({
      itemsLocalesNameKeyIdx: index('items_locales_name_key_idx').on(nameKey(table.name!)),
      itemsLocalesCorrectionNameKeyIdx: index('items_locales_correction_name_key_idx').on(
        nameKey(table.correction_name!),
      ),
    }),
  })
  // Los niveles de un monstruo se leen por su `parent_id`, y el índice de Payload empieza por `order`.
  extendTable({
    table: schema.tables.monsters_numbers as never,
    extraConfig: (table) => ({
      monstersNumbersParentIdx: index('monsters_numbers_parent_idx').on(table.parent!),
    }),
  })
  return schema
}
