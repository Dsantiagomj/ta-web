import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "index_texts_locales" ALTER COLUMN "home_checklists_title" SET DEFAULT 'Checklists';
  ALTER TABLE "index_texts_locales" ALTER COLUMN "home_checklists_lead" SET DEFAULT 'Elige una, marca lo hecho y ve lo que falta. Sin cuenta, el progreso se guarda en tu navegador.';
  ALTER TABLE "index_texts_locales" ALTER COLUMN "home_author_offline_text" SET DEFAULT 'Emite en Twitch y en Kick.';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "index_texts_locales" ALTER COLUMN "home_checklists_title" SET DEFAULT 'Checklists para ir a por tu Dofus';
  ALTER TABLE "index_texts_locales" ALTER COLUMN "home_checklists_lead" SET DEFAULT 'Para los Dofus más largos, paso a paso. Sin cuenta: el progreso se guarda en tu navegador.';
  ALTER TABLE "index_texts_locales" ALTER COLUMN "home_author_offline_text" SET DEFAULT 'Emite en Twitch y en Kick; si sigues el canal, Twitch te avisa cuando empiece.';`)
}
