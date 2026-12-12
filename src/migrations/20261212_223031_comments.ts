import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "member_comment" (
  	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  	"member_id" text NOT NULL,
  	"guide_id" integer NOT NULL,
  	"body" text NOT NULL,
  	"status" text DEFAULT 'published' NOT NULL,
  	"hidden_by" text,
  	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
  	"edited_at" timestamp (3) with time zone,
  	"reports_cleared_at" timestamp (3) with time zone
  );
  
  CREATE TABLE "member_comment_report" (
  	"comment_id" uuid NOT NULL,
  	"reporter_id" text NOT NULL,
  	"reason" text NOT NULL,
  	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
  	CONSTRAINT "member_comment_report_comment_id_reporter_id_pk" PRIMARY KEY("comment_id","reporter_id")
  );
  
  CREATE TABLE "member_comment_block" (
  	"member_id" text PRIMARY KEY NOT NULL,
  	"blocked_by" text,
  	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "member_comment" ADD CONSTRAINT "member_comment_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_comment_report" ADD CONSTRAINT "member_comment_report_comment_id_member_comment_id_fk" FOREIGN KEY ("comment_id") REFERENCES "public"."member_comment"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_comment_report" ADD CONSTRAINT "member_comment_report_reporter_id_member_id_fk" FOREIGN KEY ("reporter_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_comment_block" ADD CONSTRAINT "member_comment_block_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "member_comment_guide_idx" ON "member_comment" USING btree ("guide_id","status","created_at");
  CREATE INDEX "member_comment_member_id_idx" ON "member_comment" USING btree ("member_id");
  CREATE INDEX "member_comment_report_reporter_idx" ON "member_comment_report" USING btree ("reporter_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "member_comment" CASCADE;
  DROP TABLE "member_comment_report" CASCADE;
  DROP TABLE "member_comment_block" CASCADE;`)
}
