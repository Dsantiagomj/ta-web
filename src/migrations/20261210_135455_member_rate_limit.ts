import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "member_rate_limit" (
  	"id" text PRIMARY KEY NOT NULL,
  	"key" text NOT NULL,
  	"count" integer NOT NULL,
  	"last_request" bigint NOT NULL,
  	CONSTRAINT "member_rate_limit_key_unique" UNIQUE("key")
  );
  `)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "member_rate_limit" CASCADE;`)
}
