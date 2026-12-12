import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "member_avatar" (
  	"member_id" text PRIMARY KEY NOT NULL,
  	"image" "bytea" NOT NULL,
  	"version" text NOT NULL,
  	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "member_profile" ADD COLUMN "gender" text;
  ALTER TABLE "member_profile" ADD COLUMN "server" text;
  ALTER TABLE "member_avatar" ADD CONSTRAINT "member_avatar_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "member_avatar" CASCADE;
  ALTER TABLE "member_profile" DROP COLUMN "gender";
  ALTER TABLE "member_profile" DROP COLUMN "server";`)
}
