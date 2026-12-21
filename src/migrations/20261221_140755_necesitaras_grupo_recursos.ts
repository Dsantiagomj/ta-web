import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "checklists_steps_needs" ALTER COLUMN "category" SET DEFAULT 'resources';
  ALTER TABLE "checklists_pre_needs" ALTER COLUMN "category" SET DEFAULT 'resources';
  ALTER TABLE "_checklists_v_version_steps_needs" ALTER COLUMN "category" SET DEFAULT 'resources';
  ALTER TABLE "_checklists_pre_needs_v" ALTER COLUMN "category" SET DEFAULT 'resources';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "checklists_steps_needs" ALTER COLUMN "category" DROP DEFAULT;
  ALTER TABLE "checklists_pre_needs" ALTER COLUMN "category" DROP DEFAULT;
  ALTER TABLE "_checklists_v_version_steps_needs" ALTER COLUMN "category" DROP DEFAULT;
  ALTER TABLE "_checklists_pre_needs_v" ALTER COLUMN "category" DROP DEFAULT;`)
}
