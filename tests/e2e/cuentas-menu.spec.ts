import { expect, test } from '@playwright/test'

import { signedInBrowser } from './fixtures/cuentas-personaje'

// El menú de la cuenta de la cabecera (DESIGN.md, Header account button), en un navegador
// contra el servidor de producción con las cuentas encendidas: quién juega, la fila del plan,
// «Mi cuenta» y «Cerrar sesión», sin Apariencia (con sesión vive en Mi cuenta).
const trigger = (page: import('@playwright/test').Page) =>
  page.getByRole('button', { name: /^Tu cuenta:/ })
const menu = (page: import('@playwright/test').Page) =>
  page.getByRole('dialog', { name: /^Tu cuenta:/ })

test('con sesión, el menú enseña tu personaje y su servidor, sin correo, con la fila «Cuenta gratis»', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await page.goto('/')
  await trigger(page).click()
  await expect(menu(page)).toContainText('Lin · Tal Kasha')
  await expect(menu(page)).not.toContainText(email)
  const plan = menu(page).getByRole('link', { name: /^Cuenta gratis/ })
  await expect(plan).toContainText('Ver Premium')
  await expect(plan).toHaveAttribute('href', '/cuenta/suscripcion')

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

test('con sesión, Apariencia vive en Mi cuenta: ni engranaje ni Apariencia en el menú', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInBrowser(playwright, browser)
  await page.goto('/')
  await expect(trigger(page)).toBeVisible()
  await expect(page.getByRole('button', { name: /^Apariencia: / })).toBeHidden()

  await trigger(page).click()
  await expect(menu(page)).not.toContainText('Apariencia')
  await expect(menu(page).getByRole('radio')).toHaveCount(0)
  await menu(page).getByRole('link', { name: 'Mi cuenta' }).click()
  await expect(page.getByRole('region', { name: 'Apariencia' })).toBeVisible()
  await context.close()
})

test('sin sesión, el engranaje sigue en la cabecera', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('button', { name: /^Apariencia: / })).toBeVisible()
})
