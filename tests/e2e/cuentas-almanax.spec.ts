import { expect, test, type Page } from '@playwright/test'

import { ORIGIN } from './fixtures/cuentas-api'
import { scriptKb } from './fixtures/peso'

// El Almanax, entero y sin cuenta: el buscador busca en los días sembrados (tests/e2e/seed/almanax.ts)
// y el calendario responde. La lista de ofrendas, en cuentas-ofrendas.spec.ts.

const ALMANAX = '/almanax'
const finder = (page: Page) => page.getByRole('region', { name: 'Encuentra el bonus que esperas' })

test('sin sesión, el acceso de la cabecera lleva al buscador, que busca, filtra y descarga', async ({
  browser,
}) => {
  const context = await browser.newContext({ baseURL: ORIGIN })
  const page = await context.newPage()
  await page.goto(ALMANAX)
  await expect(page.getByRole('main')).not.toContainText('Premium')
  // El buscador queda debajo del calendario, que también lleva a él.
  await page.getByRole('link', { name: '¿Esperas un bonus? Búscalo aquí abajo' }).click()
  await expect(finder(page).getByRole('searchbox')).toBeInViewport()
  await page.goto(ALMANAX)

  const access = page.getByRole('link', { name: 'Busca cualquier bonus' })
  await expect(access).toBeInViewport()
  await access.click()
  const field = finder(page).getByRole('searchbox')
  await expect(field).toBeInViewport()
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
  const calendar = page.getByRole('region', { name: 'Calendario' })
  await calendar
    .getByRole('button', { name: /^Copiar / })
    .nth(3)
    .click()
  await expect(page.getByText(/^Copiado: /)).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  // El calendario que responde llega al verse: el del servidor ya estaba pintado.
  await calendar
    .getByRole('button', { name: / de .+: / })
    .nth(3)
    .click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await context.close()
})
