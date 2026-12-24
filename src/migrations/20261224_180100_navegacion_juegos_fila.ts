import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// La fila «Juegos» en la «Navegación» que Torre ya guardó: sin ella la web la enseña igual, al
// final, pero el panel no deja guardar otro cambio porque falta una sección. Va delante de la
// primera de las que aún no tienen página, o al final si ya no queda ninguna.
export const ADD_GAMES_ROW = sql`
  WITH "saved" AS (
    SELECT "_parent_id" AS "parent",
      COALESCE(MIN("_order") FILTER (WHERE "soon"), MAX("_order") + 1) AS "at"
    FROM "navigation_sections" GROUP BY "_parent_id"
    HAVING NOT bool_or("key" = 'juegos')
  ), "moved" AS (
    UPDATE "navigation_sections" AS "row" SET "_order" = "row"."_order" + 1
    FROM "saved" WHERE "row"."_parent_id" = "saved"."parent" AND "row"."_order" >= "saved"."at"
  ), "added" AS (
    INSERT INTO "navigation_sections" ("_order", "_parent_id", "id", "key", "visible", "soon")
    SELECT "at", "parent", substr(md5('juegos' || "parent"), 1, 24), 'juegos', true, false FROM "saved"
    RETURNING "id"
  )
  INSERT INTO "navigation_sections_locales" ("label", "title", "description", "_locale", "_parent_id")
  SELECT 'Juegos', 'Juegos', 'Adivina el mapa y adivina el monstruo, con un reto nuevo cada día.', 'es', "id"
  FROM "added"`

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(ADD_GAMES_ROW)
}

/** La fila la quita la migración anterior al volver atrás, con el valor de su tipo. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
