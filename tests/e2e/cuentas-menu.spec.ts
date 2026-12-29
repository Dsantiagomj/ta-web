import { expect, test } from '@playwright/test'

import { newClient } from './fixtures/cuentas-api'
import { signedInBrowser } from './fixtures/cuentas-personaje'
import { grantPremium } from './fixtures/cuentas-premium'

// La escena de la cuenta en la cabecera (DESIGN.md, Header account button), en un navegador
// contra el servidor de producción con las cuentas encendidas: quién juega, la fila del plan,
// «Resumen y ajustes» y «Cerrar sesión», sin Apariencia (con sesión vive en Mi cuenta).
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

  await menu(page).getByRole('link', { name: 'Resumen y ajustes' }).click()
  await expect(page).toHaveURL(/\/cuenta$/)
  await context.close()
})

test('el menú lleva a tus sitios, y a una cuenta gratis le dice qué es de Premium (AU-31)', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await page.goto('/')
  await trigger(page).click()
  const places = menu(page).locator('.acct-places').getByRole('link')
  await expect(places).toHaveText([
    'Tablero',
    'Intercambio de almas',
    'Planificador Premium',
    'Guías guardadas Premium',
  ])
  // Nada se sale de su fila ni empuja a lo de al lado, tampoco en el móvil más estrecho.
  await page.setViewportSize({ width: 320, height: 700 })
  const overflows = () =>
    menu(page).evaluate(
      (el) =>
        [...el.querySelectorAll('.acct-place, .acct-row')].filter(
          (row) => row.scrollWidth > row.clientWidth,
        ).length,
    )
  await expect.poll(overflows).toBe(0)

  await grantPremium(email)
  await page.reload()
  await trigger(page).click()
  await expect(places).toHaveText([
    'Tablero',
    'Intercambio de almas',
    'Planificador',
    'Guías guardadas',
  ])
  await places.filter({ hasText: 'Planificador' }).click()
  await expect(page).toHaveURL(/\/planificador$/)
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
  await menu(page).getByRole('link', { name: 'Resumen y ajustes' }).click()
  await page.getByRole('main').getByRole('link', { name: 'Perfil', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Apariencia' })).toBeVisible()
  await context.close()
})

test('la escena de la cuenta y las de las secciones se turnan, y se cierra como ellas', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInBrowser(playwright, browser)
  await page.goto('/checklists')
  await trigger(page).click()
  await expect(menu(page)).toBeVisible()
  await expect(trigger(page)).toHaveAttribute('aria-expanded', 'true')
  await expect(menu(page).locator('.acct-fig__who')).toHaveAttribute('src', /\/cuerpos\//)

  await page.getByRole('button', { name: 'Dofus', exact: true }).click()
  await expect(menu(page)).toBeHidden()
  await trigger(page).click()
  await expect(menu(page)).toBeVisible()
  await expect(page.locator('#menu-dofus')).toBeHidden()

  await page.keyboard.press('Escape')
  await expect(menu(page)).toBeHidden()
  await expect(trigger(page)).toBeFocused()
  await context.close()
})

test('sin sesión, el engranaje sigue en la cabecera', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('button', { name: /^Apariencia: / })).toBeVisible()
})

test('«Cerrar sesión» cierra la sesión en el servidor, no solo en la pantalla', async ({
  playwright,
  browser,
}) => {
  const { context, page, cookie } = await signedInBrowser(playwright, browser)
  // La misma cookie, guardada fuera del navegador: vale antes de salir y deja de valer después.
  const kept = await newClient(playwright, { cookie })
  expect(await (await kept.get('/api/me')).json()).toMatchObject({ signedIn: true })

  await page.goto('/')
  // Un rastro de la cuenta, y lo del planificador de un personaje de otra, que no se toca. Lo del
  // propio, en cuentas-planificador.spec.ts.
  const planner = 'ta-web:planner:un-personaje'
  await page.evaluate((key) => {
    localStorage.setItem('ta-encima:una-guia', '4')
    localStorage.setItem(key, '{"picks":["dofus-ocre"]}')
  }, planner)
  await trigger(page).click()
  const answer = page.waitForResponse('**/api/auth/sign-out')
  await menu(page).getByRole('button', { name: 'Cerrar sesión' }).click()
  expect((await answer).status()).toBe(200)
  await expect(page.locator('header a.acct-in')).toBeVisible()
  expect(
    await page.evaluate(
      (key) => [localStorage.getItem('ta-encima:una-guia'), localStorage.getItem(key)],
      planner,
    ),
  ).toEqual([null, '{"picks":["dofus-ocre"]}'])

  expect(await (await kept.get('/api/me')).json()).toEqual({ signedIn: false })
  await kept.dispose()
  await page.goto('/cuenta')
  await expect(page).toHaveURL(/\/entrar\?next=/)
  await context.close()
})
