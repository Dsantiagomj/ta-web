import { type Page } from '@playwright/test'

/**
 * Espera a que React haya hidratado la página. Un nodo que la prueba mete en el body antes de
 * eso no coincide con el HTML del servidor: React pinta de nuevo el documento entero y, al
 * hacerlo, quita los atributos de <html> (también el estilo que la prueba le puso) y lo que la
 * prueba añadió. En un runner lento `goto` vuelve antes de la hidratación. Next mete
 * `next-route-announcer` en el body desde un efecto de su router, que corre al terminar.
 */
export async function hydrated(page: Page) {
  await page.waitForSelector('next-route-announcer', { state: 'attached' })
}
