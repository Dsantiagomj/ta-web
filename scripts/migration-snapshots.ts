// Las fotos del esquema (.json) que `payload migrate:create` deja junto a cada migración.
// Payload solo lee la más nueva, para calcular la siguiente migración: las demás sobran.
import { readdirSync, rmSync } from 'node:fs'
import path from 'node:path'

export const MIGRATIONS_DIR = path.resolve(import.meta.dirname, '../src/migrations')

/** Las fotos del esquema, de la más vieja a la más nueva (el nombre empieza por la fecha). */
export function migrationSnapshots(dir: string = MIGRATIONS_DIR): string[] {
  return readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .sort()
}

/** Borra todas las fotos menos la más nueva y devuelve las borradas. */
export function pruneMigrationSnapshots(dir: string = MIGRATIONS_DIR): string[] {
  const old = migrationSnapshots(dir).slice(0, -1)
  for (const file of old) rmSync(path.join(dir, file))
  return old
}
