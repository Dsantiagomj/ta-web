import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."member_progress_kind" AS ENUM('quest', 'step', 'prereq', 'owned', 'soul');
  CREATE TABLE "member_profile" (
  	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  	"member_id" text NOT NULL,
  	"name" text NOT NULL,
  	"is_default" boolean DEFAULT false NOT NULL,
  	"breed_id" integer,
  	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "member_progress" (
  	"profile_id" uuid NOT NULL,
  	"kind" "member_progress_kind" NOT NULL,
  	"key" text NOT NULL,
  	"value" jsonb NOT NULL,
  	"at" bigint NOT NULL,
  	"removed" boolean DEFAULT false NOT NULL,
  	CONSTRAINT "member_progress_profile_id_kind_key_pk" PRIMARY KEY("profile_id","kind","key")
  );
  
  ALTER TABLE "member_profile" ADD CONSTRAINT "member_profile_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_progress" ADD CONSTRAINT "member_progress_profile_id_member_profile_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."member_profile"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "member_profile_member_id_idx" ON "member_profile" USING btree ("member_id");
  CREATE UNIQUE INDEX "member_profile_one_default_idx" ON "member_profile" USING btree ("member_id") WHERE "member_profile"."is_default";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "member_profile" CASCADE;
  DROP TABLE "member_progress" CASCADE;
  DROP TYPE "public"."member_progress_kind";`)
}
