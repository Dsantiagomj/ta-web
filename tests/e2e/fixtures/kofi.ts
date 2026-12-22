import { type Page } from '@playwright/test'

import { hydrated } from './hydrated'

/**
 * Aleja el pie con una caja alta antes del Ko-fi flotante y vuelve arriba: si la página lo
 * enseña, queda pegado abajo y a la vista, mida lo que mida la página de prueba (cerca del pie se
 * aparca y se desvanece). Espera a la hidratación: antes, la caja la quitaría React.
 */
export async function farFromFooter(page: Page) {
  await hydrated(page)
  await page.evaluate(() => {
    const room = document.createElement('div')
    room.style.height = '3000px'
    document.querySelector('.kofi-dock')!.before(room)
    scrollTo({ top: 0, behavior: 'instant' })
  })
}
