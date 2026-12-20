import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "member_progress_import" (
  	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  	"member_id" text NOT NULL,
  	"profile_id" uuid NOT NULL,
  	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
  	"undone_at" timestamp (3) with time zone
  );
  
  CREATE TABLE "member_progress_import_row" (
  	"import_id" uuid NOT NULL,
  	"kind" "member_progress_kind" NOT NULL,
  	"key" text NOT NULL,
  	"prev_value" jsonb,
  	"prev_at" bigint,
  	"prev_removed" boolean,
  	"new_at" bigint NOT NULL,
  	CONSTRAINT "member_progress_import_row_import_id_kind_key_pk" PRIMARY KEY("import_id","kind","key")
  );
  
  ALTER TABLE "member_progress_import" ADD CONSTRAINT "member_progress_import_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_progress_import" ADD CONSTRAINT "member_progress_import_profile_id_member_profile_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."member_profile"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_progress_import_row" ADD CONSTRAINT "member_progress_import_row_import_id_member_progress_import_id_fk" FOREIGN KEY ("import_id") REFERENCES "public"."member_progress_import"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "member_progress_import_member_idx" ON "member_progress_import" USING btree ("member_id","created_at");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "member_progress_import" CASCADE;
  DROP TABLE "member_progress_import_row" CASCADE;`)
}
