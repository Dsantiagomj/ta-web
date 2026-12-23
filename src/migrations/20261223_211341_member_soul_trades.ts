import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "member_trade_list" (
  	"profile_id" uuid PRIMARY KEY NOT NULL,
  	"listed_at" timestamp (3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "member_trade_hold" (
  	"profile_id" uuid NOT NULL,
  	"monster_id" integer NOT NULL,
  	"quantity" integer NOT NULL,
  	CONSTRAINT "member_trade_hold_profile_id_monster_id_pk" PRIMARY KEY("profile_id","monster_id")
  );
  
  CREATE TABLE "member_trade" (
  	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  	"server" text NOT NULL,
  	"from_member_id" text NOT NULL,
  	"from_profile_id" uuid NOT NULL,
  	"to_member_id" text NOT NULL,
  	"to_profile_id" uuid NOT NULL,
  	"status" text DEFAULT 'open' NOT NULL,
  	"turn" text DEFAULT 'to' NOT NULL,
  	"round" integer DEFAULT 1 NOT NULL,
  	"from_confirmed_at" timestamp (3) with time zone,
  	"to_confirmed_at" timestamp (3) with time zone,
  	"from_read_at" timestamp (3) with time zone,
  	"to_read_at" timestamp (3) with time zone,
  	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
  	"expires_at" timestamp (3) with time zone NOT NULL,
  	"closed_at" timestamp (3) with time zone
  );
  
  CREATE TABLE "member_trade_item" (
  	"trade_id" uuid NOT NULL,
  	"round" integer NOT NULL,
  	"side" text NOT NULL,
  	"monster_id" integer NOT NULL,
  	"quantity" integer NOT NULL,
  	CONSTRAINT "member_trade_item_trade_id_round_side_monster_id_pk" PRIMARY KEY("trade_id","round","side","monster_id")
  );
  
  CREATE TABLE "member_trade_event" (
  	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  	"trade_id" uuid NOT NULL,
  	"member_id" text NOT NULL,
  	"kind" text NOT NULL,
  	"round" integer NOT NULL,
  	"body" text,
  	"hidden_by" text,
  	"reports_cleared_at" timestamp (3) with time zone,
  	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "member_trade_report" (
  	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  	"trade_id" uuid NOT NULL,
  	"event_id" uuid,
  	"reporter_id" text NOT NULL,
  	"reason" text NOT NULL,
  	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "member_trade_change" (
  	"trade_id" uuid NOT NULL,
  	"profile_id" uuid NOT NULL,
  	"monster_id" integer NOT NULL,
  	"before" integer NOT NULL,
  	"after" integer NOT NULL,
  	"undone_at" timestamp (3) with time zone,
  	CONSTRAINT "member_trade_change_trade_id_profile_id_monster_id_pk" PRIMARY KEY("trade_id","profile_id","monster_id")
  );
  
  ALTER TABLE "member_trade_list" ADD CONSTRAINT "member_trade_list_profile_id_member_profile_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."member_profile"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_trade_hold" ADD CONSTRAINT "member_trade_hold_profile_id_member_profile_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."member_profile"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_trade" ADD CONSTRAINT "member_trade_from_member_id_member_id_fk" FOREIGN KEY ("from_member_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_trade" ADD CONSTRAINT "member_trade_from_profile_id_member_profile_id_fk" FOREIGN KEY ("from_profile_id") REFERENCES "public"."member_profile"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_trade" ADD CONSTRAINT "member_trade_to_member_id_member_id_fk" FOREIGN KEY ("to_member_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_trade" ADD CONSTRAINT "member_trade_to_profile_id_member_profile_id_fk" FOREIGN KEY ("to_profile_id") REFERENCES "public"."member_profile"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_trade_item" ADD CONSTRAINT "member_trade_item_trade_id_member_trade_id_fk" FOREIGN KEY ("trade_id") REFERENCES "public"."member_trade"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_trade_event" ADD CONSTRAINT "member_trade_event_trade_id_member_trade_id_fk" FOREIGN KEY ("trade_id") REFERENCES "public"."member_trade"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_trade_event" ADD CONSTRAINT "member_trade_event_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_trade_report" ADD CONSTRAINT "member_trade_report_trade_id_member_trade_id_fk" FOREIGN KEY ("trade_id") REFERENCES "public"."member_trade"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_trade_report" ADD CONSTRAINT "member_trade_report_event_id_member_trade_event_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."member_trade_event"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_trade_report" ADD CONSTRAINT "member_trade_report_reporter_id_member_id_fk" FOREIGN KEY ("reporter_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_trade_change" ADD CONSTRAINT "member_trade_change_trade_id_member_trade_id_fk" FOREIGN KEY ("trade_id") REFERENCES "public"."member_trade"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_trade_change" ADD CONSTRAINT "member_trade_change_profile_id_member_profile_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."member_profile"("id") ON DELETE cascade ON UPDATE no action;
  CREATE UNIQUE INDEX "member_trade_pair_idx" ON "member_trade" USING btree (least("from_profile_id", "to_profile_id"),greatest("from_profile_id", "to_profile_id")) WHERE "member_trade"."status" in ('open', 'accepted');
  CREATE INDEX "member_trade_from_member_idx" ON "member_trade" USING btree ("from_member_id");
  CREATE INDEX "member_trade_to_member_idx" ON "member_trade" USING btree ("to_member_id");
  CREATE INDEX "member_trade_from_profile_idx" ON "member_trade" USING btree ("from_profile_id");
  CREATE INDEX "member_trade_to_profile_idx" ON "member_trade" USING btree ("to_profile_id");
  CREATE INDEX "member_trade_over_idx" ON "member_trade" USING btree (coalesce("closed_at", "expires_at"));
  CREATE INDEX "member_trade_event_trade_idx" ON "member_trade_event" USING btree ("trade_id","created_at");
  CREATE INDEX "member_trade_event_member_idx" ON "member_trade_event" USING btree ("member_id");
  CREATE UNIQUE INDEX "member_trade_report_trade_idx" ON "member_trade_report" USING btree ("trade_id","reporter_id") WHERE "member_trade_report"."event_id" is null;
  CREATE UNIQUE INDEX "member_trade_report_event_idx" ON "member_trade_report" USING btree ("event_id","reporter_id") WHERE "member_trade_report"."event_id" is not null;
  CREATE INDEX "member_trade_report_reporter_idx" ON "member_trade_report" USING btree ("reporter_id");
  CREATE INDEX "member_trade_change_profile_idx" ON "member_trade_change" USING btree ("profile_id");
  CREATE INDEX "member_progress_repeated_soul_idx" ON "member_progress" USING btree ("profile_id","key") WHERE "member_progress"."kind" = 'soul' and not "member_progress"."removed" and "member_progress"."value" ? 'n';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "member_trade_list" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "member_trade_hold" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "member_trade" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "member_trade_item" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "member_trade_event" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "member_trade_report" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "member_trade_change" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "member_trade_list" CASCADE;
  DROP TABLE "member_trade_hold" CASCADE;
  DROP TABLE "member_trade" CASCADE;
  DROP TABLE "member_trade_item" CASCADE;
  DROP TABLE "member_trade_event" CASCADE;
  DROP TABLE "member_trade_report" CASCADE;
  DROP TABLE "member_trade_change" CASCADE;
  DROP INDEX "member_progress_repeated_soul_idx";`)
}
