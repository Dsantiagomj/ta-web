import { expect, test } from '@playwright/test'

import { signedInBrowser } from './fixtures/cuentas-personaje'
import { fillCharacters, grantPremium } from './fixtures/cuentas-premium'

// La lista de ofrendas de Premium en /almanax: los días del calendario, para cuántos personajes y
// la misma lista encima del juego. Los días sembrados, en tests/e2e/seed/almanax.ts.

const OPEN = 'Abrir la lista de ofrendas en una ventana pequeña encima del juego'

test('la lista suma los días marcados para un personaje, un servidor o 40 ofrendas, y va encima del juego', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  await fillCharacters(email, 3)
  await page.goto('/almanax')
  const list = page.getByRole('region', { name: 'Tus ofrendas' })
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
