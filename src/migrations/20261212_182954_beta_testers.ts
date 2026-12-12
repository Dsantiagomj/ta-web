import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * La lista empieza con las cuentas del panel (Torre y Daniel, los primeros testers): sus
 * correos se copian en la base, así que ninguno queda escrito en el repositorio. Repetirla no
 * duplica nada.
 */
export async function seedFromPanelAccounts(db: MigrateUpArgs['db']): Promise<void> {
  await db.execute(sql`
    INSERT INTO "beta_testers" ("email", "note")
    SELECT DISTINCT lower(trim("email")), 'Cuenta del panel' FROM "users"
    WHERE trim(coalesce("email", '')) <> ''
    ON CONFLICT ("email") DO NOTHING;`)
}

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "beta_testers" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"email" varchar NOT NULL,
  	"note" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "beta_testers_id" integer;
  CREATE UNIQUE INDEX "beta_testers_email_idx" ON "beta_testers" USING btree ("email");
  CREATE INDEX "beta_testers_updated_at_idx" ON "beta_testers" USING btree ("updated_at");
  CREATE INDEX "beta_testers_created_at_idx" ON "beta_testers" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_beta_testers_fk" FOREIGN KEY ("beta_testers_id") REFERENCES "public"."beta_testers"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_beta_testers_id_idx" ON "payload_locked_documents_rels" USING btree ("beta_testers_id");`)
  await seedFromPanelAccounts(db)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  // Payload genera el DROP TABLE … CASCADE primero, que ya se lleva la clave ajena, y luego
  // falla al quitarla: va al revés.
  await db.execute(sql`
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_beta_testers_fk";
  DROP INDEX "payload_locked_documents_rels_beta_testers_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "beta_testers_id";
  DROP TABLE "beta_testers";`)
}
