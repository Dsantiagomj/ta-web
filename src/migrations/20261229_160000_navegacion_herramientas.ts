import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// La sección «Comunidad» pasa a llamarse «Herramientas»: su escena reúne también los juegos y lo
// que se usa dentro del juego. Solo cambia en la «Navegación» guardada el texto que Torre no tocó.

const BEFORE = {
  name: 'Comunidad',
  text: 'Encuentra con quién jugar y habla con los demás.',
}
const AFTER = { name: 'Herramientas', text: 'Para planear, jugar y encontrar con quién.' }

const rename = (from: typeof BEFORE, to: typeof BEFORE) => sql`
  UPDATE "navigation_sections_locales" AS "text" SET
    "label" = CASE WHEN "text"."label" = ${from.name} THEN ${to.name} ELSE "text"."label" END,
    "title" = CASE WHEN "text"."title" = ${from.name} THEN ${to.name} ELSE "text"."title" END,
    "description" = CASE
      WHEN "text"."description" = ${from.text} THEN ${to.text} ELSE "text"."description" END
  FROM "navigation_sections" AS "row"
  WHERE "text"."_parent_id" = "row"."id" AND "row"."key" = 'comunidad'
    AND "text"."_locale" = 'es'`

export const RENAME_COMMUNITY = rename(BEFORE, AFTER)
export const RESTORE_COMMUNITY = rename(AFTER, BEFORE)

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(RENAME_COMMUNITY)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(RESTORE_COMMUNITY)
}
