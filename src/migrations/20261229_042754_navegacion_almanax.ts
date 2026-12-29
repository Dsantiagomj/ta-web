import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// La sección «Almanax» de «Navegación». Su fila la pone la migración siguiente: Postgres no deja usar
// un valor nuevo de un tipo en la misma transacción que lo añade.
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_navigation_sections_key" ADD VALUE IF NOT EXISTS 'almanax' BEFORE 'clases';`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DELETE FROM "navigation_sections" WHERE "key" = 'almanax';
  ALTER TABLE "navigation_sections" ALTER COLUMN "key" SET DATA TYPE text;
  DROP TYPE "public"."enum_navigation_sections_key";
  CREATE TYPE "public"."enum_navigation_sections_key" AS ENUM('misiones', 'dofus', 'checklists', 'comunidad', 'juegos', 'clases', 'mazmorras');
  ALTER TABLE "navigation_sections" ALTER COLUMN "key" SET DATA TYPE "public"."enum_navigation_sections_key" USING "key"::"public"."enum_navigation_sections_key";`)
}
