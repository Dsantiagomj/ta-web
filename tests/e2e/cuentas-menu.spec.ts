import { expect, test } from '@playwright/test'

import { signedInBrowser } from './fixtures/cuentas-personaje'

// El menú de la cuenta de la cabecera (DESIGN.md, Header account button), en un navegador
// contra el servidor de producción con las cuentas encendidas: quién juega, Apariencia dentro
// del menú (el engranaje se esconde con sesión), «Mi cuenta» y nada de Premium.
const trigger = (page: import('@playwright/test').Page) =>
  page.getByRole('button', { name: /^Tu cuenta:/ })
const menu = (page: import('@playwright/test').Page) =>
  page.getByRole('dialog', { name: /^Tu cuenta:/ })

test('con sesión, el menú enseña tu personaje y su servidor, sin correo ni Premium', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await page.goto('/')
  await trigger(page).click()
  await expect(menu(page)).toContainText('Lin · Tal Kasha')
  await expect(menu(page)).not.toContainText(email)
  await expect(menu(page)).not.toContainText(/Premium|Cuenta gratis|Suscripción/)

  await menu(page).getByRole('link', { name: 'Mi cuenta' }).click()
  await expect(page).toHaveURL(/\/cuenta$/)
  await context.close()
})

test('sin personaje, el menú invita a crearlo', async ({ playwright, browser }) => {
  const { context, page } = await signedInBrowser(playwright, browser, { character: null })
  await page.goto('/')
  await trigger(page).click()
  await expect(menu(page)).toContainText('Aún sin personaje')
  await menu(page)
    .getByRole('link', { name: /Crea tu personaje/ })
    .click()
  await expect(page).toHaveURL(/\/cuenta\/bienvenida/)
  await context.close()
})

test('con sesión, Apariencia vive en el menú: el engranaje se esconde y el cambio se guarda', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInBrowser(playwright, browser)
  await page.goto('/')
  await expect(trigger(page)).toBeVisible()
  await expect(page.getByRole('button', { name: /^Apariencia: / })).toBeHidden()

  await trigger(page).click()
  await menu(page).getByText('Claro', { exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'light')
  await menu(page).getByLabel('Bonta').check({ force: true })
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'bonta')

  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'light')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'bonta')
  await context.close()
})

test('sin sesión, el engranaje sigue en la cabecera', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('button', { name: /^Apariencia: / })).toBeVisible()
})
