import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "site_settings" ADD COLUMN "notice_active" boolean DEFAULT false;
  ALTER TABLE "site_settings" ADD COLUMN "notice_url" varchar;
  ALTER TABLE "site_settings" ADD COLUMN "notice_starts_at" timestamp(3) with time zone;
  ALTER TABLE "site_settings" ADD COLUMN "notice_ends_at" timestamp(3) with time zone;
  ALTER TABLE "site_settings_locales" ADD COLUMN "notice_text" varchar;
  ALTER TABLE "site_settings_locales" ADD COLUMN "notice_label" varchar;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "site_settings" DROP COLUMN "notice_active";
  ALTER TABLE "site_settings" DROP COLUMN "notice_url";
  ALTER TABLE "site_settings" DROP COLUMN "notice_starts_at";
  ALTER TABLE "site_settings" DROP COLUMN "notice_ends_at";
  ALTER TABLE "site_settings_locales" DROP COLUMN "notice_text";
  ALTER TABLE "site_settings_locales" DROP COLUMN "notice_label";`)
}
