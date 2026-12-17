import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "member_saved_guide" (
  	"member_id" text NOT NULL,
  	"guide_id" integer NOT NULL,
  	"saved_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
  	CONSTRAINT "member_saved_guide_member_id_guide_id_pk" PRIMARY KEY("member_id","guide_id")
  );
  
  ALTER TABLE "member_saved_guide" ADD CONSTRAINT "member_saved_guide_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "member_saved_guide_member_idx" ON "member_saved_guide" USING btree ("member_id","saved_at");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "member_saved_guide" CASCADE;`)
}
