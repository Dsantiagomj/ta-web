import { expect, test } from '@playwright/test'

import { signedInBrowser } from './fixtures/cuentas-personaje'
import { CUENTAS_E2E } from './fixtures/cuentas-server'

// Una donación de Ko-fi da Premium: el código de «Suscripción» en su mensaje, el aviso de Ko-fi y
// la página ya con Premium.
test('donar en Ko-fi con el código de la cuenta da 30 días de Premium', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInBrowser(playwright, browser)
  await page.goto('/cuenta/suscripcion')
  const support = page.getByRole('region', { name: 'Cómo tener Premium' })
  const code = await support.locator('code').innerText()
  expect(code).toMatch(/^TA-[0-9A-Z]{8}$/)

  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await support.getByRole('button', { name: 'Copiar el código' }).click()
  await expect(page.getByText('Código copiado')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(code)

  const notice = (id: string, amount: string) =>
    page.request.post('/api/apoyos/kofi', {
      form: {
        data: JSON.stringify({
          verification_token: CUENTAS_E2E.kofiToken,
          kofi_transaction_id: id,
          type: 'Donation',
          timestamp: new Date().toISOString(),
          from_name: 'Ana',
          email: 'otro-correo@torrentearcano.test',
          message: `¡Gracias, Torre! ${code}`,
          amount,
          currency: 'EUR',
        }),
      },
    })
  const id = crypto.randomUUID()
  expect((await notice(`${id}-poco`, '3.98')).status()).toBe(200)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Gratis', exact: true })).toBeVisible()

  // Ko-fi puede avisar dos veces de lo mismo: cuenta una.
  for (const _ of [1, 2]) expect((await notice(id, '3.99')).status()).toBe(200)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Premium', exact: true })).toBeVisible()
  const end = new Intl.DateTimeFormat('es', { dateStyle: 'long', timeZone: 'Europe/Madrid' })
  const month = end.format(Date.now() + 30 * 24 * 60 * 60 * 1000)
  await expect(page.getByRole('region', { name: 'Suma más días' })).toContainText(
    `Tu Premium va hasta el ${month}.`,
  )
  await context.close()
})

test('/premium dice cómo se consigue y lleva a «Suscripción»', async ({ page }) => {
  await page.goto('/premium')
  const card = page.getByRole('region', { name: 'Cómo tener Premium' })
  await expect(card).toContainText('desde 3,99 dólares o euros')
  await card.getByRole('link', { name: 'Conseguir Premium' }).click()
  await expect(page).toHaveURL(/\/entrar\?next=%2Fcuenta%2Fsuscripcion$/)
})
