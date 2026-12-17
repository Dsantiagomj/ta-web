import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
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

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "member_step_note" CASCADE;`)
}
