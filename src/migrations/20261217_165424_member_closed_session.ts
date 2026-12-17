import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "member_closed_session" (
  	"token_hash" text PRIMARY KEY NOT NULL,
  	"member_id" text NOT NULL,
  	"reason" text NOT NULL,
  	"closed_at" timestamp (3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "member_closed_session" ADD CONSTRAINT "member_closed_session_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "member_closed_session_member_idx" ON "member_closed_session" USING btree ("member_id","closed_at");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "member_closed_session" CASCADE;`)
}
