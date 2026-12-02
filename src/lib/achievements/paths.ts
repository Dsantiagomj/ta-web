// Las vías de una página de logro (El monárquico: Traidor y No traidor): la validación del
// panel. Cómo reparten las misiones lo decide splitPaths (src/lib/achievements/page.ts).
import { achievementStrings } from './strings'

/**
 * Ninguna vía o al menos dos, todas con nombre: una sola no divide nada, y una en blanco
 * anula la división (splitPaths no sabría cuál es cuál).
 */
export function validatePaths(value: unknown): true | string {
  const rows: { name?: unknown }[] = Array.isArray(value) ? value : []
  if (rows.length === 1) return achievementStrings.admin.pathsTooFew
  const blank = rows.some((row) => typeof row?.name !== 'string' || !row.name.trim())
  return blank ? achievementStrings.admin.pathsBlank : true
}
