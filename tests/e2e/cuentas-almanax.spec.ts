import { expect, test, type Page } from '@playwright/test'

import { newClient, ORIGIN } from './fixtures/cuentas-api'
import { signedInBrowser } from './fixtures/cuentas-personaje'
import { grantPremium } from './fixtures/cuentas-premium'
import { scriptKb } from './fixtures/peso'

// El buscador de bonus de /almanax: con Premium busca en los días sembrados
// (tests/e2e/seed/almanax.ts); sin él, la invitación, y los días no salen del servidor.

const ALMANAX = '/almanax'
const YEAR = '/api/almanax/anio'
const finder = (page: Page) => page.getByRole('region', { name: 'Encuentra el bonus que esperas' })
const access = (page: Page) => page.getByRole('link', { name: /^Busca cualquier bonus/ })

test('con Premium, el acceso de la cabecera lleva al buscador, que busca, filtra y descarga', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  // /api/me deja la pista de Premium para la carga siguiente.
  await page.goto(ALMANAX)
  await expect(finder(page).getByRole('searchbox')).toBeVisible()
  await page.reload()

  await expect(access(page)).toBeInViewport()
  await expect(access(page)).not.toContainText(/Premium/, { useInnerText: true })
  // El calendario va en el sitio de los próximos días, y lleva al buscador, que queda debajo.
  await expect(page.getByRole('region', { name: 'Los próximos días' })).toBeHidden()
  await page.getByRole('link', { name: '¿Esperas un bonus? Búscalo aquí abajo' }).click()
  await expect(finder(page).getByRole('searchbox')).toBeInViewport()
  await page.reload()

  await access(page).click()
  const field = finder(page).getByRole('searchbox')
  await expect(field).toBeInViewport()
  await expect(finder(page).getByRole('link', { name: 'Ver Premium' })).toHaveCount(0)
  await expect(finder(page).getByRole('listitem')).toHaveCount(3)

  await field.fill('JALATOS botin')
  await expect(finder(page).getByRole('heading', { level: 3 })).toHaveText(
    /^\d+ días en todo el año$/,
  )
  await expect(finder(page).getByRole('listitem')).toHaveCount(9)
  const download = page.waitForEvent('download')
  await finder(page).getByRole('button', { name: 'Añadir a mi calendario' }).click()
  expect((await download).suggestedFilename()).toBe('almanax.ics')

  await finder(page).getByRole('button', { name: 'Experiencia', exact: true }).click()
  await expect(finder(page)).toContainText('Ningún día coincide')
  await finder(page).getByRole('button', { name: 'Quitar los filtros' }).click()
  await finder(page).getByRole('listitem').first().getByRole('button').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await context.close()
})

test('sin Premium, la invitación con un ejemplo, y el servidor no da los días', async ({
  playwright,
  browser,
}) => {
  const visitor = await newClient(playwright)
  expect((await visitor.get(YEAR)).status()).toBe(401)
  await visitor.dispose()

  const { context, page } = await signedInBrowser(playwright, browser)
  await page.goto(ALMANAX)
  await expect(access(page)).toContainText('Premium')
  await expect(finder(page).getByRole('link', { name: 'Ver Premium' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Los próximos días' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Búscalo aquí abajo/ })).toBeHidden()
  await expect(finder(page).getByRole('listitem')).toHaveCount(3)
  await expect(finder(page).getByRole('searchbox')).toHaveCount(0)
  expect((await page.request.get(YEAR)).status()).toBe(403)
  await context.close()
})

test('sin sesión, el JavaScript cabe en lo de los índices y el calendario responde al llegar a él', async ({
  browser,
}) => {
  const context = await browser.newContext({
    baseURL: ORIGIN,
    permissions: ['clipboard-read', 'clipboard-write'],
  })
  const page = await context.newPage()
  await page.goto(ALMANAX, { waitUntil: 'networkidle' })
  expect(await scriptKb(page)).toBeLessThan(155)

  // Cada día copia su ofrenda sin abrirse.
  const days = page.getByRole('region', { name: 'Los próximos días' })
  await days
    .getByRole('button', { name: /^Copiar / })
    .first()
    .click()
  await expect(page.getByText(/^Copiado: /)).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  // El calendario que responde llega después, al bajar: el del servidor ya estaba pintado.
  await page
    .getByRole('region', { name: 'Calendario' })
    .getByRole('button', { name: / de .+: / })
    .nth(3)
    .click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await context.close()
})
