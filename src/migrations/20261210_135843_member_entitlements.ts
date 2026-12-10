import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."member_entitlement_source" AS ENUM('manual', 'polar', 'paddle', 'kofi');
  CREATE TYPE "public"."member_entitlement_status" AS ENUM('active', 'canceled', 'past_due', 'revoked');
  CREATE TABLE "member_entitlement" (
  	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  	"member_id" text NOT NULL,
  	"source" "member_entitlement_source" NOT NULL,
  	"plan" text NOT NULL,
  	"status" "member_entitlement_status" NOT NULL,
  	"current_period_end" timestamp (3) with time zone,
  	"provider_ref" text,
  	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "member_entitlement" ADD CONSTRAINT "member_entitlement_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "member_entitlement_member_id_idx" ON "member_entitlement" USING btree ("member_id");
  CREATE UNIQUE INDEX "member_entitlement_provider_ref_idx" ON "member_entitlement" USING btree ("source","provider_ref") WHERE "member_entitlement"."provider_ref" is not null;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "member_entitlement" CASCADE;
  DROP TYPE "public"."member_entitlement_source";
  DROP TYPE "public"."member_entitlement_status";`)
}
