import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "checklists_steps_needs" ALTER COLUMN "quantity" DROP DEFAULT;
  ALTER TABLE "_checklists_v_version_steps_needs" ALTER COLUMN "quantity" DROP DEFAULT;
  ALTER TABLE "checklists_steps_needs" ADD COLUMN "hidden" boolean;
  ALTER TABLE "checklists" ADD COLUMN "needs_from_guides" boolean DEFAULT true;
  ALTER TABLE "_checklists_v_version_steps_needs" ADD COLUMN "hidden" boolean;
  ALTER TABLE "_checklists_v" ADD COLUMN "version_needs_from_guides" boolean DEFAULT true;`)
  // A mano: las checklists que ya están guardan en sus pasos la lista entera. Siguen como están
  // hasta que cada una se quede solo con sus excepciones (src/lib/checklists/guide-needs.ts).
  await db.execute(sql`
   UPDATE "checklists" SET "needs_from_guides" = false;
  UPDATE "_checklists_v" SET "version_needs_from_guides" = false;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "checklists_steps_needs" ALTER COLUMN "quantity" SET DEFAULT 1;
  ALTER TABLE "_checklists_v_version_steps_needs" ALTER COLUMN "quantity" SET DEFAULT 1;
  ALTER TABLE "checklists_steps_needs" DROP COLUMN "hidden";
  ALTER TABLE "checklists" DROP COLUMN "needs_from_guides";
  ALTER TABLE "_checklists_v_version_steps_needs" DROP COLUMN "hidden";
  ALTER TABLE "_checklists_v" DROP COLUMN "version_needs_from_guides";`)
}
