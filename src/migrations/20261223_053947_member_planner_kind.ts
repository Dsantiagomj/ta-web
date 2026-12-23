import { MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."member_progress_kind" ADD VALUE IF NOT EXISTS 'planner';`)
}

// Volver atrás no toca la base: Postgres no quita valores de un tipo, y rehacerlo obligaría a borrar
// lo del planificador de cada cuenta, que el navegador no vuelve a subir porque ya lo dio por
// guardado. La web de antes funciona con el tipo y sus filas puestos.
export async function down(): Promise<void> {}
