import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "member_support_payment" (
  	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  	"source" "member_entitlement_source" NOT NULL,
  	"ref" text NOT NULL,
  	"member_id" text,
  	"payer_key" text,
  	"payer_name" text,
  	"amount_cents" integer,
  	"currency" text,
  	"paid_at" timestamp (3) with time zone NOT NULL,
  	"keep_until" timestamp (3) with time zone NOT NULL,
  	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "member_support_link" (
  	"member_id" text PRIMARY KEY NOT NULL,
  	"code" text NOT NULL,
  	CONSTRAINT "member_support_link_code_unique" UNIQUE("code")
  );
  
  ALTER TABLE "member_support_payment" ADD CONSTRAINT "member_support_payment_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_support_link" ADD CONSTRAINT "member_support_link_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;
  CREATE UNIQUE INDEX "member_support_payment_ref_idx" ON "member_support_payment" USING btree ("source","ref");
  CREATE INDEX "member_support_payment_member_id_idx" ON "member_support_payment" USING btree ("member_id");
  CREATE INDEX "member_support_payment_waiting_idx" ON "member_support_payment" USING btree ("source","payer_key") WHERE "member_support_payment"."member_id" is null;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "member_support_payment" CASCADE;
  DROP TABLE "member_support_link" CASCADE;`)
}
