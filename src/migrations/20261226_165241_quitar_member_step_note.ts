import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * Pasa a la cuenta las notas que la versión anterior escribió en `member_step_note` después de que
 * la migración de `member_note` las copiara (durante aquel despliegue). Las de antes no se miran: ya
 * se copiaron, y si faltan es porque su dueño las borró. Se juntan con la nota que la cuenta tenga en
 * ese paso, la más reciente primero, sin repetir una que ya esté entera. El minuto de margen cubre lo
 * escrito entre aquella copia y su registro.
 */
const LATE_NOTES_TO_ACCOUNT = sql`
  WITH late AS (
    SELECT p."member_id", n."guide_id", n."step", n."text", max(n."updated_at") AS "updated_at"
    FROM "member_step_note" n
    JOIN "member_profile" p ON p."id" = n."profile_id"
    LEFT JOIN "member_note" a ON a."member_id" = p."member_id"
      AND a."guide_id" = n."guide_id" AND a."step" = n."step"
    WHERE n."updated_at" > (
        SELECT max("created_at") - interval '1 minute' FROM "payload_migrations"
        WHERE "name" = '20261223_024321_member_note'
      )
      AND (a."text" IS NULL OR strpos(
          E'\\n\\n' || a."text" || E'\\n\\n', E'\\n\\n' || n."text" || E'\\n\\n'
        ) = 0)
    GROUP BY p."member_id", n."guide_id", n."step", n."text"
  ), joined AS (
    SELECT "member_id", "guide_id", "step",
      string_agg("text", E'\\n\\n' ORDER BY "updated_at" DESC, "text") AS "text",
      max("updated_at") AS "updated_at"
    FROM late
    GROUP BY "member_id", "guide_id", "step"
  )
  INSERT INTO "member_note" AS a ("member_id", "guide_id", "step", "text", "updated_at")
  SELECT "member_id", "guide_id", "step", "text", "updated_at" FROM joined
  ON CONFLICT ("member_id", "guide_id", "step") DO UPDATE SET
    "text" = CASE WHEN EXCLUDED."updated_at" > a."updated_at"
      THEN EXCLUDED."text" || E'\\n\\n' || a."text"
      ELSE a."text" || E'\\n\\n' || EXCLUDED."text" END,
    "updated_at" = greatest(a."updated_at", EXCLUDED."updated_at");`

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(LATE_NOTES_TO_ACCOUNT)
  await db.execute(sql`
   DROP TABLE "member_step_note" CASCADE;`)
}

/** Vuelve a crear la tabla, vacía: sus filas no se recuperan. */
export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "member_step_note" (
  	"profile_id" uuid NOT NULL,
  	"guide_id" integer NOT NULL,
  	"step" text NOT NULL,
  	"text" text NOT NULL,
  	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
  	CONSTRAINT "member_step_note_profile_id_guide_id_step_pk" PRIMARY KEY("profile_id","guide_id","step")
  );
  
  ALTER TABLE "member_step_note" ADD CONSTRAINT "member_step_note_profile_id_member_profile_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."member_profile"("id") ON DELETE cascade ON UPDATE no action;`)
}
