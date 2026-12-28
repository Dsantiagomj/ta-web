import { legacySource } from './legacy-keys'

/**
 * De qué checklists antiguas es una clave (puede ser de más de una). `legacySource` decide según
 * cuál sea «la de esta página»; sin página, se prueba cada prefijo como si lo fuera, así que se
 * reconoce lo mismo que la migración de las páginas.
 */
export function legacySources(key: string): string[] {
  const own = [null, key.split(':')[0], key.split('_')[1] ?? null]
  return [...new Set(own.flatMap((candidate) => legacySource(key, candidate) ?? []))]
}
