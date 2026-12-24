import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "member_trade_report" ADD COLUMN "reviewed_at" timestamp (3) with time zone;
  CREATE INDEX "member_trade_report_pending_idx" ON "member_trade_report" USING btree ("trade_id") WHERE "member_trade_report"."reviewed_at" is null;
  ALTER TABLE "member_trade_event" DROP COLUMN "reports_cleared_at";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "member_trade_report_pending_idx";
  ALTER TABLE "member_trade_event" ADD COLUMN "reports_cleared_at" timestamp (3) with time zone;
  ALTER TABLE "member_trade_report" DROP COLUMN "reviewed_at";`)
}
