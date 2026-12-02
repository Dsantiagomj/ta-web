import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "achievement_pages_paths" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "achievement_pages_paths_locales" (
  	"name" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "_achievement_pages_v_version_paths" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_achievement_pages_v_version_paths_locales" (
  	"name" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "achievement_pages_paths" ADD CONSTRAINT "achievement_pages_paths_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."achievement_pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "achievement_pages_paths_locales" ADD CONSTRAINT "achievement_pages_paths_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."achievement_pages_paths"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_achievement_pages_v_version_paths" ADD CONSTRAINT "_achievement_pages_v_version_paths_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_achievement_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_achievement_pages_v_version_paths_locales" ADD CONSTRAINT "_achievement_pages_v_version_paths_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_achievement_pages_v_version_paths"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "achievement_pages_paths_order_idx" ON "achievement_pages_paths" USING btree ("_order");
  CREATE INDEX "achievement_pages_paths_parent_id_idx" ON "achievement_pages_paths" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "achievement_pages_paths_locales_locale_parent_id_unique" ON "achievement_pages_paths_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "achievement_pages_paths_locales_parent_id_idx" ON "achievement_pages_paths_locales" USING btree ("_parent_id");
  CREATE INDEX "_achievement_pages_v_version_paths_order_idx" ON "_achievement_pages_v_version_paths" USING btree ("_order");
  CREATE INDEX "_achievement_pages_v_version_paths_parent_id_idx" ON "_achievement_pages_v_version_paths" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_achievement_pages_v_version_paths_locales_locale_parent_id_" ON "_achievement_pages_v_version_paths_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_achievement_pages_v_version_paths_locales_parent_id_idx" ON "_achievement_pages_v_version_paths_locales" USING btree ("_parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "achievement_pages_paths" CASCADE;
  DROP TABLE "achievement_pages_paths_locales" CASCADE;
  DROP TABLE "_achievement_pages_v_version_paths" CASCADE;
  DROP TABLE "_achievement_pages_v_version_paths_locales" CASCADE;`)
}
