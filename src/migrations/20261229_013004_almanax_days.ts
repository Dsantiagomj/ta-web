import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "almanax_days" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"date" varchar NOT NULL,
  	"item_id" integer,
  	"quantity" numeric NOT NULL,
  	"kamas" numeric NOT NULL,
  	"refreshed_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "almanax_days_locales" (
  	"bonus_type" varchar NOT NULL,
  	"bonus" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "almanax_days_id" integer;
  ALTER TABLE "almanax_days" ADD CONSTRAINT "almanax_days_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "almanax_days_locales" ADD CONSTRAINT "almanax_days_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."almanax_days"("id") ON DELETE cascade ON UPDATE no action;
  CREATE UNIQUE INDEX "almanax_days_date_idx" ON "almanax_days" USING btree ("date");
  CREATE INDEX "almanax_days_item_idx" ON "almanax_days" USING btree ("item_id");
  CREATE INDEX "almanax_days_updated_at_idx" ON "almanax_days" USING btree ("updated_at");
  CREATE INDEX "almanax_days_created_at_idx" ON "almanax_days" USING btree ("created_at");
  CREATE UNIQUE INDEX "almanax_days_locales_locale_parent_id_unique" ON "almanax_days_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "almanax_days_locales_parent_id_idx" ON "almanax_days_locales" USING btree ("_parent_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_almanax_days_fk" FOREIGN KEY ("almanax_days_id") REFERENCES "public"."almanax_days"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_almanax_days_id_idx" ON "payload_locked_documents_rels" USING btree ("almanax_days_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  // Borrar la tabla con CASCADE ya quita la clave de payload_locked_documents_rels.
  await db.execute(sql`
   ALTER TABLE "almanax_days" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "almanax_days_locales" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "almanax_days" CASCADE;
  DROP TABLE "almanax_days_locales" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_almanax_days_fk";
  
  DROP INDEX "payload_locked_documents_rels_almanax_days_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "almanax_days_id";`)
}
