// Las vías de una página de logro (El monárquico: Traidor y No traidor): la validación del
// panel. Cómo reparten las misiones lo decide splitPaths (src/lib/achievements/page.ts).
import { achievementStrings } from './strings'

/** Ninguna vía o al menos dos: una sola no divide nada. */
export function validatePaths(value: unknown[] | null | undefined): true | string {
  const count = value?.length ?? 0
  return count === 0 || count >= 2 ? true : achievementStrings.admin.pathsTooFew
}
