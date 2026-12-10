import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "member" (
  	"id" text PRIMARY KEY NOT NULL,
  	"name" text NOT NULL,
  	"email" text NOT NULL,
  	"email_verified" boolean DEFAULT false NOT NULL,
  	"image" text,
  	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
  	CONSTRAINT "member_email_unique" UNIQUE("email")
  );
  
  CREATE TABLE "member_session" (
  	"id" text PRIMARY KEY NOT NULL,
  	"expires_at" timestamp (3) with time zone NOT NULL,
  	"token" text NOT NULL,
  	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
  	"ip_address" text,
  	"user_agent" text,
  	"user_id" text NOT NULL,
  	CONSTRAINT "member_session_token_unique" UNIQUE("token")
  );
  
  CREATE TABLE "member_account" (
  	"id" text PRIMARY KEY NOT NULL,
  	"account_id" text NOT NULL,
  	"provider_id" text NOT NULL,
  	"user_id" text NOT NULL,
  	"access_token" text,
  	"refresh_token" text,
  	"id_token" text,
  	"access_token_expires_at" timestamp (3) with time zone,
  	"refresh_token_expires_at" timestamp (3) with time zone,
  	"scope" text,
  	"password" text,
  	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "member_verification" (
  	"id" text PRIMARY KEY NOT NULL,
  	"identifier" text NOT NULL,
  	"value" text NOT NULL,
  	"expires_at" timestamp (3) with time zone NOT NULL,
  	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "member_session" ADD CONSTRAINT "member_session_user_id_member_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "member_account" ADD CONSTRAINT "member_account_user_id_member_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "member_session_user_id_idx" ON "member_session" USING btree ("user_id");
  CREATE INDEX "member_account_user_id_idx" ON "member_account" USING btree ("user_id");
  CREATE INDEX "member_verification_identifier_idx" ON "member_verification" USING btree ("identifier");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "member" CASCADE;
  DROP TABLE "member_session" CASCADE;
  DROP TABLE "member_account" CASCADE;
  DROP TABLE "member_verification" CASCADE;`)
}
