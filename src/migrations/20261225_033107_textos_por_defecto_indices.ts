import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'
import { sql } from '@payloadcms/db-postgres'

// Los textos por defecto de /metalogros (src/lib/site-copy/defaults.ts) también son el valor por
// defecto de sus columnas. Solo cambia ese valor: los textos ya guardados se quedan como están.
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "index_texts_locales" ALTER COLUMN "metalogros_title" SET DEFAULT 'Misiones y logros';
  ALTER TABLE "index_texts_locales" ALTER COLUMN "metalogros_seo_title" SET DEFAULT 'Misiones y logros de Dofus';`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "index_texts_locales" ALTER COLUMN "metalogros_title" SET DEFAULT 'Todos los metalogros';
  ALTER TABLE "index_texts_locales" ALTER COLUMN "metalogros_seo_title" SET DEFAULT 'Todos los metalogros de Dofus';`)
}
