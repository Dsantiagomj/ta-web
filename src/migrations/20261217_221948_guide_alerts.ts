import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "quest_guides_locales" ADD COLUMN "change_note" varchar;
  ALTER TABLE "_quest_guides_v_locales" ADD COLUMN "version_change_note" varchar;
  ALTER TABLE "member_saved_guide" ADD COLUMN "seen_at" timestamp (3) with time zone DEFAULT now() NOT NULL;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "quest_guides_locales" DROP COLUMN "change_note";
  ALTER TABLE "_quest_guides_v_locales" DROP COLUMN "version_change_note";
  ALTER TABLE "member_saved_guide" DROP COLUMN "seen_at";`)
}
