import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "checklists_steps_segments" ADD COLUMN "guide_id" integer;
  ALTER TABLE "_checklists_v_version_steps_segments" ADD COLUMN "guide_id" integer;
  ALTER TABLE "checklists_steps_segments" ADD CONSTRAINT "checklists_steps_segments_guide_id_quest_guides_id_fk" FOREIGN KEY ("guide_id") REFERENCES "public"."quest_guides"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_checklists_v_version_steps_segments" ADD CONSTRAINT "_checklists_v_version_steps_segments_guide_id_quest_guides_id_fk" FOREIGN KEY ("guide_id") REFERENCES "public"."quest_guides"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "checklists_steps_segments_guide_idx" ON "checklists_steps_segments" USING btree ("guide_id");
  CREATE INDEX "_checklists_v_version_steps_segments_guide_idx" ON "_checklists_v_version_steps_segments" USING btree ("guide_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "checklists_steps_segments" DROP CONSTRAINT "checklists_steps_segments_guide_id_quest_guides_id_fk";
  
  ALTER TABLE "_checklists_v_version_steps_segments" DROP CONSTRAINT "_checklists_v_version_steps_segments_guide_id_quest_guides_id_fk";
  
  DROP INDEX "checklists_steps_segments_guide_idx";
  DROP INDEX "_checklists_v_version_steps_segments_guide_idx";
  ALTER TABLE "checklists_steps_segments" DROP COLUMN "guide_id";
  ALTER TABLE "_checklists_v_version_steps_segments" DROP COLUMN "guide_id";`)
}
