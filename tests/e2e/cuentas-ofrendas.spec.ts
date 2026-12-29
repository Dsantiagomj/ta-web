import { expect, test, type Page } from '@playwright/test'

import { signedInBrowser } from './fixtures/cuentas-personaje'
import { fillCharacters, grantPremium } from './fixtures/cuentas-premium'

// La lista de ofrendas de /almanax: los días del calendario, para cuántos personajes y, con Premium,
// la misma lista encima del juego. Los días sembrados, en tests/e2e/seed/almanax.ts.

const OPEN = 'Abrir la lista de ofrendas en una ventana pequeña encima del juego'

/** La lista llega al bajar hasta ella. */
async function reachList(page: Page) {
  const list = page.getByRole('region', { name: 'Tus ofrendas' })
  await page.mouse.wheel(0, 500)
  await expect(list.getByRole('radio').first()).toBeVisible()
  return list
}

test('con cuenta gratis la lista está entera, sin «Encima del juego»', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInBrowser(playwright, browser)
  await page.goto('/almanax')
  const list = await reachList(page)
  await list.getByRole('radio', { name: 'Hoy' }).check()
  await list.getByRole('radio', { name: 'Otra cantidad' }).check()
  await list.getByRole('textbox').fill('40')
  await expect(list.getByText('Un día, 40 ofrendas')).toBeVisible()
  await expect(page.getByRole('button', { name: OPEN })).toHaveCount(0)
  await context.close()
})

test('con Premium, la lista suma los días marcados para un personaje, un servidor o 40 ofrendas, y va encima del juego', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  await fillCharacters(email, 3)
  await page.goto('/almanax')
  const list = await reachList(page)
  await list.getByRole('radio', { name: 'Hoy' }).check()
  await expect(list.getByRole('listitem')).toHaveCount(1)
  const total = list.getByRole('listitem').locator('strong')
  const one = Number((await total.textContent())!.replace(/\D/g, ''))

  await list.getByRole('radio', { name: 'Un servidor' }).check()
  await expect(list.getByRole('combobox')).toHaveText('Tal Kasha, 3 personajes')
  await expect(total).toHaveText(`× ${one * 3}`)
  await list.getByRole('radio', { name: 'Otra cantidad' }).check()
  await list.getByRole('textbox').fill('40')
  await expect(total).toHaveText(`× ${one * 40}`)

  // Un día más, desde el calendario; y sigue ahí al volver.
  const calendar = page.getByRole('region', { name: 'Calendario' })
  await calendar
    .getByRole('button', { name: /^En tu lista/, pressed: false })
    .first()
    .click()
  await expect(list.getByRole('listitem')).toHaveCount(2)
  await page.reload()
  await reachList(page)
  await expect(list.getByRole('listitem')).toHaveCount(2)
  await expect(list.getByRole('textbox')).toHaveValue('40')

  // Chromium tiene Document Picture-in-Picture: la ventana llega como otra página.
  const [overlay] = await Promise.all([
    context.waitForEvent('page'),
    page.getByRole('button', { name: OPEN }).click(),
  ])
  await expect(overlay.locator('.ov__where')).toHaveText('2 días, 40 ofrendas cada día')
  await expect(overlay.getByRole('listitem')).toHaveCount(2)
  await overlay.getByRole('radio', { name: 'Un personaje' }).check()
  await expect(overlay.getByRole('listitem').first().locator('strong')).toHaveText(`× ${one}`)
  await expect(total.first()).toHaveText(`× ${one}`)
  await context.close()
})
