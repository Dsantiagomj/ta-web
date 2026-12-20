import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "member_import_offer" (
  	"member_id" text PRIMARY KEY NOT NULL,
  	"answered_at" timestamp (3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "member_import_offer" ADD CONSTRAINT "member_import_offer_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;`)
  // UX-01: las cuentas que ya existen tuvieron su primera vez; ningún navegador vuelve a
  // ofrecerles importar solo (lo de cada navegador queda aparte y se trae desde su cuenta).
  await db.execute(sql`
   INSERT INTO "member_import_offer" ("member_id") SELECT "id" FROM "member" ON CONFLICT DO NOTHING;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "member_import_offer" CASCADE;`)
}
