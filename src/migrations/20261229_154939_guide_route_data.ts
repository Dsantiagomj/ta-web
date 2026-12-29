import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_quests_repeats" AS ENUM('daily', 'weekly');
  ALTER TABLE "quests" ADD COLUMN "repeats" "enum_quests_repeats";
  ALTER TABLE "subareas" ADD COLUMN "world_id" numeric;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "quests" DROP COLUMN "repeats";
  ALTER TABLE "subareas" DROP COLUMN "world_id";
  DROP TYPE "public"."enum_quests_repeats";`)
}
