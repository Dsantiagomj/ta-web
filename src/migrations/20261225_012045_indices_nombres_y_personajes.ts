import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE INDEX "items_locales_name_key_idx" ON "items_locales" USING btree (lower(trim(regexp_replace(translate("name", 'ÁÀÄÂÉÈËÊÍÌÏÎÓÒÖÔÚÙÜÛÑÇáàäâéèëêíìïîóòöôúùüûñçŌōǑǒ', 'aaaaeeeeiiiioooouuuuncaaaaeeeeiiiioooouuuuncoooo'), '[^[:alnum:]]+', ' ', 'g'))));
  CREATE INDEX "items_locales_correction_name_key_idx" ON "items_locales" USING btree (lower(trim(regexp_replace(translate("correction_name", 'ÁÀÄÂÉÈËÊÍÌÏÎÓÒÖÔÚÙÜÛÑÇáàäâéèëêíìïîóòöôúùüûñçŌōǑǒ', 'aaaaeeeeiiiioooouuuuncaaaaeeeeiiiioooouuuuncoooo'), '[^[:alnum:]]+', ' ', 'g'))));
  CREATE INDEX "monsters_numbers_parent_idx" ON "monsters_numbers" USING btree ("parent_id");
  CREATE INDEX "member_progress_import_profile_idx" ON "member_progress_import" USING btree ("profile_id");
  CREATE INDEX "member_post_profile_idx" ON "member_post" USING btree ("profile_id");
  CREATE INDEX "member_post_person_profile_idx" ON "member_post_person" USING btree ("profile_id");
  CREATE INDEX "member_mute_profile_idx" ON "member_mute" USING btree ("profile_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "items_locales_name_key_idx";
  DROP INDEX "items_locales_correction_name_key_idx";
  DROP INDEX "monsters_numbers_parent_idx";
  DROP INDEX "member_progress_import_profile_idx";
  DROP INDEX "member_post_profile_idx";
  DROP INDEX "member_post_person_profile_idx";
  DROP INDEX "member_mute_profile_idx";`)
}
