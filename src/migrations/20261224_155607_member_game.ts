import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "member_game" (
  	"member_id" text NOT NULL,
  	"game" text NOT NULL,
  	"day" date NOT NULL,
  	"round" integer DEFAULT 0 NOT NULL,
  	"misses" integer DEFAULT 0 NOT NULL,
  	"points" integer DEFAULT 0 NOT NULL,
  	"open" boolean DEFAULT true NOT NULL,
  	"moved_at" timestamp (3) with time zone NOT NULL,
  	CONSTRAINT "member_game_member_id_game_day_pk" PRIMARY KEY("member_id","game","day")
  );
  
  ALTER TABLE "member_game" ADD CONSTRAINT "member_game_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "member_game_day_idx" ON "member_game" USING btree ("day");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "member_game" CASCADE;`)
}
