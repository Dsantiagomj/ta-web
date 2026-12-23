import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "member_post" (
  	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  	"member_id" text NOT NULL,
  	"profile_id" uuid NOT NULL,
  	"target_kind" text NOT NULL,
  	"target_ref" text NOT NULL,
  	"target_name" text NOT NULL,
  	"server" text NOT NULL,
  	"level" integer NOT NULL,
  	"needed" integer NOT NULL,
  	"body" text NOT NULL,
  	"status" text DEFAULT 'open' NOT NULL,
  	"hidden_by" text,
  	"reports_cleared_at" timestamp (3) with time zone,
  	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
  	"expires_at" timestamp (3) with time zone NOT NULL
  );
  
  CREATE TABLE "member_post_person" (
  	"post_id" uuid NOT NULL,
  	"member_id" text NOT NULL,
  	"profile_id" uuid NOT NULL,
  	"joined_at" timestamp (3) with time zone,
  	"last_read_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
  	CONSTRAINT "member_post_person_post_id_member_id_pk" PRIMARY KEY("post_id","member_id")
  );
  
  CREATE TABLE "member_post_message" (
  	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  	"post_id" uuid NOT NULL,
  	"member_id" text NOT NULL,
  	"body" text NOT NULL,
  	"hidden_by" text,
  	"reports_cleared_at" timestamp (3) with time zone,
  	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "member_post_report" (
  	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  	"post_id" uuid NOT NULL,
  	"message_id" uuid,
  	"reporter_id" text NOT NULL,
  	"reason" text NOT NULL,
  	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "member_mute" (
  	"member_id" text NOT NULL,
  	"muted_id" text NOT NULL,
  	"profile_id" uuid,
  	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
  	CONSTRAINT "member_mute_member_id_muted_id_pk" PRIMARY KEY("member_id","muted_id")
  );
  
  ALTER TABLE "member_post" ADD CONSTRAINT "member_post_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_post" ADD CONSTRAINT "member_post_profile_id_member_profile_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."member_profile"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_post_person" ADD CONSTRAINT "member_post_person_post_id_member_post_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."member_post"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_post_person" ADD CONSTRAINT "member_post_person_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_post_person" ADD CONSTRAINT "member_post_person_profile_id_member_profile_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."member_profile"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_post_message" ADD CONSTRAINT "member_post_message_post_id_member_post_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."member_post"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_post_message" ADD CONSTRAINT "member_post_message_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_post_report" ADD CONSTRAINT "member_post_report_post_id_member_post_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."member_post"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_post_report" ADD CONSTRAINT "member_post_report_message_id_member_post_message_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."member_post_message"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_post_report" ADD CONSTRAINT "member_post_report_reporter_id_member_id_fk" FOREIGN KEY ("reporter_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_mute" ADD CONSTRAINT "member_mute_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_mute" ADD CONSTRAINT "member_mute_muted_id_member_id_fk" FOREIGN KEY ("muted_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_mute" ADD CONSTRAINT "member_mute_profile_id_member_profile_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."member_profile"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "member_post_target_idx" ON "member_post" USING btree ("target_kind","target_ref","server","expires_at");
  CREATE INDEX "member_post_member_id_idx" ON "member_post" USING btree ("member_id");
  CREATE INDEX "member_post_expires_at_idx" ON "member_post" USING btree ("expires_at");
  CREATE INDEX "member_post_person_member_id_idx" ON "member_post_person" USING btree ("member_id");
  CREATE INDEX "member_post_message_post_idx" ON "member_post_message" USING btree ("post_id","created_at");
  CREATE INDEX "member_post_message_member_id_idx" ON "member_post_message" USING btree ("member_id");
  CREATE UNIQUE INDEX "member_post_report_post_idx" ON "member_post_report" USING btree ("post_id","reporter_id") WHERE "member_post_report"."message_id" is null;
  CREATE UNIQUE INDEX "member_post_report_message_idx" ON "member_post_report" USING btree ("message_id","reporter_id") WHERE "member_post_report"."message_id" is not null;
  CREATE INDEX "member_post_report_reporter_idx" ON "member_post_report" USING btree ("reporter_id");
  CREATE INDEX "member_mute_muted_id_idx" ON "member_mute" USING btree ("muted_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "member_post" CASCADE;
  DROP TABLE "member_post_person" CASCADE;
  DROP TABLE "member_post_message" CASCADE;
  DROP TABLE "member_post_report" CASCADE;
  DROP TABLE "member_mute" CASCADE;`)
}
