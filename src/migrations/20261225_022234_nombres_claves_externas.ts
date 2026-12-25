import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'
import { sql } from '@payloadcms/db-postgres'

// Desde la 3.94, Payload acorta él mismo los nombres de clave externa de más de 63 letras; antes
// los cortaba Postgres. Solo cambia el nombre: se renombra, en vez de borrar y volver a crear cada
// clave como la migración generada, para no comprobar de nuevo todas las filas en el despliegue.
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "_quest_guides_v_version_summary_needs_dungeons" RENAME CONSTRAINT "_quest_guides_v_version_summary_needs_dungeons_dungeon_id_dunge" TO "_quest_guides_v_version_summary_needs_dungeons_dung_62d7aea2_fk";
  ALTER TABLE "_quest_guides_v_version_summary_reward_items" RENAME CONSTRAINT "_quest_guides_v_version_summary_reward_items_item_id_items_id_f" TO "_quest_guides_v_version_summary_reward_items_item_i_4ad0b43d_fk";
  ALTER TABLE "_achievement_pages_v_version_prerequisites" RENAME CONSTRAINT "_achievement_pages_v_version_prerequisites_guide_id_quest_guide" TO "_achievement_pages_v_version_prerequisites_guide_id_cb444392_fk";
  ALTER TABLE "_achievement_groups_v" RENAME CONSTRAINT "_achievement_groups_v_version_category_id_achievement_categorie" TO "_achievement_groups_v_version_category_id_achieveme_285e53e6_fk";
  ALTER TABLE "dofus_guides_blocks_dofus_achievement" RENAME CONSTRAINT "dofus_guides_blocks_dofus_achievement_achievement_id_achievemen" TO "dofus_guides_blocks_dofus_achievement_achievement_i_12d040e8_fk";
  ALTER TABLE "dofus_guides_blocks_dofus_quests_quests" RENAME CONSTRAINT "dofus_guides_blocks_dofus_quests_quests_guide_id_quest_guides_i" TO "dofus_guides_blocks_dofus_quests_quests_guide_id_qu_d05aa1d1_fk";
  ALTER TABLE "_dofus_guides_v_blocks_dofus_achievement" RENAME CONSTRAINT "_dofus_guides_v_blocks_dofus_achievement_achievement_id_achieve" TO "_dofus_guides_v_blocks_dofus_achievement_achievemen_69d7cf7e_fk";
  ALTER TABLE "_dofus_guides_v_blocks_dofus_quests_quests" RENAME CONSTRAINT "_dofus_guides_v_blocks_dofus_quests_quests_guide_id_quest_guide" TO "_dofus_guides_v_blocks_dofus_quests_quests_guide_id_2187a0c3_fk";
  ALTER TABLE "_checklists_v_version_steps_segments" RENAME CONSTRAINT "_checklists_v_version_steps_segments_guide_id_quest_guides_id_f" TO "_checklists_v_version_steps_segments_guide_id_quest_30c3079e_fk";
  ALTER TABLE "_dungeon_pages_v_blocks_fight_monsters" RENAME CONSTRAINT "_dungeon_pages_v_blocks_fight_monsters_monster_id_monsters_id_f" TO "_dungeon_pages_v_blocks_fight_monsters_monster_id_m_5814938f_fk";
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "_quest_guides_v_version_summary_needs_dungeons" RENAME CONSTRAINT "_quest_guides_v_version_summary_needs_dungeons_dung_62d7aea2_fk" TO "_quest_guides_v_version_summary_needs_dungeons_dungeon_id_dunge";
  ALTER TABLE "_quest_guides_v_version_summary_reward_items" RENAME CONSTRAINT "_quest_guides_v_version_summary_reward_items_item_i_4ad0b43d_fk" TO "_quest_guides_v_version_summary_reward_items_item_id_items_id_f";
  ALTER TABLE "_achievement_pages_v_version_prerequisites" RENAME CONSTRAINT "_achievement_pages_v_version_prerequisites_guide_id_cb444392_fk" TO "_achievement_pages_v_version_prerequisites_guide_id_quest_guide";
  ALTER TABLE "_achievement_groups_v" RENAME CONSTRAINT "_achievement_groups_v_version_category_id_achieveme_285e53e6_fk" TO "_achievement_groups_v_version_category_id_achievement_categorie";
  ALTER TABLE "dofus_guides_blocks_dofus_achievement" RENAME CONSTRAINT "dofus_guides_blocks_dofus_achievement_achievement_i_12d040e8_fk" TO "dofus_guides_blocks_dofus_achievement_achievement_id_achievemen";
  ALTER TABLE "dofus_guides_blocks_dofus_quests_quests" RENAME CONSTRAINT "dofus_guides_blocks_dofus_quests_quests_guide_id_qu_d05aa1d1_fk" TO "dofus_guides_blocks_dofus_quests_quests_guide_id_quest_guides_i";
  ALTER TABLE "_dofus_guides_v_blocks_dofus_achievement" RENAME CONSTRAINT "_dofus_guides_v_blocks_dofus_achievement_achievemen_69d7cf7e_fk" TO "_dofus_guides_v_blocks_dofus_achievement_achievement_id_achieve";
  ALTER TABLE "_dofus_guides_v_blocks_dofus_quests_quests" RENAME CONSTRAINT "_dofus_guides_v_blocks_dofus_quests_quests_guide_id_2187a0c3_fk" TO "_dofus_guides_v_blocks_dofus_quests_quests_guide_id_quest_guide";
  ALTER TABLE "_checklists_v_version_steps_segments" RENAME CONSTRAINT "_checklists_v_version_steps_segments_guide_id_quest_30c3079e_fk" TO "_checklists_v_version_steps_segments_guide_id_quest_guides_id_f";
  ALTER TABLE "_dungeon_pages_v_blocks_fight_monsters" RENAME CONSTRAINT "_dungeon_pages_v_blocks_fight_monsters_monster_id_m_5814938f_fk" TO "_dungeon_pages_v_blocks_fight_monsters_monster_id_monsters_id_f";
  `)
}
