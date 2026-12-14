import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "ads_networks" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"active" boolean DEFAULT true,
  	"script" varchar NOT NULL,
  	"cross_origin" boolean DEFAULT false,
  	"waits_for_consent" boolean DEFAULT true,
  	"ads_txt" varchar,
  	"dashboard" varchar
  );
  
  CREATE TABLE "ads" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "ads_networks" ADD CONSTRAINT "ads_networks_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."ads"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "ads_networks_order_idx" ON "ads_networks" USING btree ("_order");
  CREATE INDEX "ads_networks_parent_id_idx" ON "ads_networks" USING btree ("_parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "ads_networks" CASCADE;
  DROP TABLE "ads" CASCADE;`)
}
