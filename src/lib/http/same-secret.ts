import { createHash, timingSafeEqual } from 'node:crypto'

/**
 * Si `given` es el secreto esperado, sin que el tiempo de la comparación diga cuántos
 * caracteres acertó: compara resúmenes del mismo largo.
 */
export function sameSecret(given: string | null | undefined, expected: string): boolean {
  if (typeof given !== 'string' || !given) return false
  const digest = (value: string) => createHash('sha256').update(value).digest()
  return timingSafeEqual(digest(given), digest(expected))
}
