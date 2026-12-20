import { type Page } from '@playwright/test'

/**
 * Aleja el pie con una caja alta antes del Ko-fi flotante y vuelve arriba: si la página lo
 * enseña, queda pegado abajo y a la vista, mida lo que mida la página de prueba (cerca del pie se
 * aparca y se desvanece).
 */
export async function farFromFooter(page: Page) {
  await page.evaluate(() => {
    const room = document.createElement('div')
    room.style.height = '3000px'
    document.querySelector('.kofi-dock')!.before(room)
    scrollTo({ top: 0, behavior: 'instant' })
  })
}
