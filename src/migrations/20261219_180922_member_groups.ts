import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "member_group" (
  	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  	"checklist_id" integer NOT NULL,
  	"owner_member_id" text NOT NULL,
  	"owner_profile_id" uuid NOT NULL,
  	"invite_code" text NOT NULL,
  	"invite_expires_at" timestamp (3) with time zone NOT NULL,
  	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
  	CONSTRAINT "member_group_invite_code_unique" UNIQUE("invite_code")
  );
  
  CREATE TABLE "member_group_member" (
  	"group_id" uuid NOT NULL,
  	"profile_id" uuid NOT NULL,
  	"member_id" text NOT NULL,
  	"checklist_id" integer NOT NULL,
  	"joined_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
  	CONSTRAINT "member_group_member_group_id_profile_id_pk" PRIMARY KEY("group_id","profile_id")
  );
  
  ALTER TABLE "member_group" ADD CONSTRAINT "member_group_owner_member_id_member_id_fk" FOREIGN KEY ("owner_member_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_group" ADD CONSTRAINT "member_group_owner_profile_id_member_profile_id_fk" FOREIGN KEY ("owner_profile_id") REFERENCES "public"."member_profile"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_group_member" ADD CONSTRAINT "member_group_member_group_id_member_group_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."member_group"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_group_member" ADD CONSTRAINT "member_group_member_profile_id_member_profile_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."member_profile"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_group_member" ADD CONSTRAINT "member_group_member_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "member_group_owner_member_idx" ON "member_group" USING btree ("owner_member_id");
  CREATE INDEX "member_group_owner_profile_idx" ON "member_group" USING btree ("owner_profile_id");
  CREATE UNIQUE INDEX "member_group_member_group_member_idx" ON "member_group_member" USING btree ("group_id","member_id");
  CREATE UNIQUE INDEX "member_group_member_profile_checklist_idx" ON "member_group_member" USING btree ("profile_id","checklist_id");
  CREATE INDEX "member_group_member_member_idx" ON "member_group_member" USING btree ("member_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "member_group" CASCADE;
  DROP TABLE "member_group_member" CASCADE;`)
}
