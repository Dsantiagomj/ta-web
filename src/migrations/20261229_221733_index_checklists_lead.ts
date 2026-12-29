import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "index_texts_locales" ALTER COLUMN "checklists_lead" SET DEFAULT 'Marca lo hecho y ve lo que falta, de la primera misión al Dofus.';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "index_texts_locales" ALTER COLUMN "checklists_lead" SET DEFAULT 'Marca lo hecho y ve lo que falta, de la primera misión al Dofus. Sin cuenta: el progreso se guarda en tu navegador.';`)
}
