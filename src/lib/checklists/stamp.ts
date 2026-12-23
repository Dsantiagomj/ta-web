import { createHash } from 'node:crypto'

/**
 * El sello de lo que pinta una checklist: lo que se pinta (`parts`) y el despliegue que lo pinta.
 * La página lo pone en la dirección de cada paso que la isla pide después, así que la CDN y el
 * navegador nunca dan un paso de una versión anterior.
 */
export function contentStamp(deploy: string | undefined, ...parts: unknown[]): string {
  const hash = createHash('sha256').update(deploy ?? '')
  for (const part of parts) hash.update('\0').update(JSON.stringify(part) ?? '')
  return hash.digest('hex').slice(0, 12)
}
