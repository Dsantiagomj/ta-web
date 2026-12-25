import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// La fila «Comunidad» en la «Navegación» que Torre ya guardó: sin ella la web la enseña igual, al
// final, pero el panel no deja guardar otro cambio porque falta una sección. Va delante de Juegos;
// si no está, delante de la primera que aún no tiene página, o al final.
export const ADD_COMMUNITY_ROW = sql`
  WITH "saved" AS (
    SELECT "_parent_id" AS "parent",
      COALESCE(
        MIN("_order") FILTER (WHERE "key" = 'juegos'),
        MIN("_order") FILTER (WHERE "soon"),
        MAX("_order") + 1
      ) AS "at"
    FROM "navigation_sections" GROUP BY "_parent_id"
    HAVING NOT bool_or("key" = 'comunidad')
  ), "moved" AS (
    UPDATE "navigation_sections" AS "row" SET "_order" = "row"."_order" + 1
    FROM "saved" WHERE "row"."_parent_id" = "saved"."parent" AND "row"."_order" >= "saved"."at"
  ), "added" AS (
    INSERT INTO "navigation_sections" ("_order", "_parent_id", "id", "key", "visible", "soon")
    SELECT "at", "parent", substr(md5('comunidad' || "parent"), 1, 24), 'comunidad', true, false
    FROM "saved"
    RETURNING "id"
  )
  INSERT INTO "navigation_sections_locales" ("label", "title", "description", "_locale", "_parent_id")
  SELECT 'Comunidad', 'Comunidad', 'Encuentra con quién jugar y habla con los demás.', 'es', "id"
  FROM "added"`

const OLD_DOFUS_TEXT = 'Las guías de Dofus y las checklists para conseguirlos.'
const NEW_DOFUS_TEXT = 'Las guías de cada Dofus y la ruta para conseguirlos.'

const replaceDofusText = (from: string, to: string) => sql`
  UPDATE "navigation_sections_locales" AS "text" SET "description" = ${to}
  FROM "navigation_sections" AS "row"
  WHERE "text"."_parent_id" = "row"."id" AND "row"."key" = 'dofus'
    AND "text"."_locale" = 'es' AND "text"."description" = ${from}`

/** La frase de Dofus ya no nombra las checklists. Si Torre escribió otra, se queda la suya. */
export const UPDATE_DOFUS_TEXT = replaceDofusText(OLD_DOFUS_TEXT, NEW_DOFUS_TEXT)
export const RESTORE_DOFUS_TEXT = replaceDofusText(NEW_DOFUS_TEXT, OLD_DOFUS_TEXT)

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(ADD_COMMUNITY_ROW)
  await db.execute(UPDATE_DOFUS_TEXT)
}

/** La fila la quita la migración anterior al volver atrás, con el valor de su tipo. */
export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(RESTORE_DOFUS_TEXT)
}
