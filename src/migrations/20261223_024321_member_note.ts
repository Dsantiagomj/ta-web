import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * Copia en `member_note` las notas de cada personaje. Las del mismo miembro, guía y paso se juntan
 * en una, la más reciente primero y sin repetir textos iguales. Solo añade: `member_step_note` no
 * cambia. Repetirla no duplica: solo escribe las notas que falten. Pero no la uses otra vez cuando la
 * web ya funcione con `member_note`: una nota borrada conserva sus filas viejas y volvería.
 */
export const NOTES_TO_ACCOUNT = sql`
  WITH distinct_note AS (
    SELECT p."member_id", n."guide_id", n."step", n."text", max(n."updated_at") AS "updated_at"
    FROM "member_step_note" n
    JOIN "member_profile" p ON p."id" = n."profile_id"
    GROUP BY p."member_id", n."guide_id", n."step", n."text"
  ), joined AS (
    SELECT "member_id", "guide_id", "step",
      string_agg("text", E'\\n\\n' ORDER BY "updated_at" DESC, "text") AS "text",
      max("updated_at") AS "updated_at"
    FROM distinct_note
    GROUP BY "member_id", "guide_id", "step"
  )
  INSERT INTO "member_note" ("member_id", "guide_id", "step", "text", "updated_at")
  SELECT "member_id", "guide_id", "step", "text", "updated_at" FROM joined
  ON CONFLICT ("member_id", "guide_id", "step") DO NOTHING;`

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "member_note" (
  	"member_id" text NOT NULL,
  	"guide_id" integer NOT NULL,
  	"step" text NOT NULL,
  	"text" text NOT NULL,
  	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
  	CONSTRAINT "member_note_member_id_guide_id_step_pk" PRIMARY KEY("member_id","guide_id","step")
  );
  
  ALTER TABLE "member_note" ADD CONSTRAINT "member_note_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;`)
  await db.execute(NOTES_TO_ACCOUNT)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "member_note" CASCADE;`)
}
