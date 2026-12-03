import { expect } from '@playwright/test'

/**
 * El valor de la cabecera Location de una redirección. Las que genera una página ISR (un
 * slug que Torre cambió, una ficha En preparación) salen con la cabecera repetida, idéntica,
 * la primera vez que se piden (`x-nextjs-cache: MISS`): Playwright junta las repetidas con
 * «, ». Los navegadores aceptan la repetición si los valores son iguales; si alguna vez
 * difieren, esta función falla.
 */
export function locationOf(headers: Record<string, string>): string {
  const values = new Set((headers.location ?? '').split(', '))
  expect(values.size, `Location: ${headers.location}`).toBe(1)
  return [...values][0]
}
