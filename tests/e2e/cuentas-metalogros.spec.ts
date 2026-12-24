import { expect, test, type Page } from '@playwright/test'

import { newClient } from './fixtures/cuentas-api'
import { signedInBrowser } from './fixtures/cuentas-personaje'
import { grantPremium } from './fixtures/cuentas-premium'
import { seedGuide } from './seed/guides'

// Los logros completos de cada personaje en /metalogros (Premium). En la semilla, «Un ciudadano
// modelo» pide solo «Esto hace aguas», y «La ocasión hace al ladrón», esa misión y dos más; «La
// gran biblioteca» está en preparación. La marca es la misma de las guías y las checklists.

const LOCK = 'Con Premium, aquí ves qué logros ya completó cada personaje.'
const quest = seedGuide.prerequisite
const row = (page: Page, name: string) => page.locator('#zona-panel .arow', { hasText: name })
const tile = (page: Page) => page.locator('.vd-tile[data-zone="astrub"]')
const noOverflow = (page: Page) =>
  expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
    .toBeLessThanOrEqual(0)

test('con Premium, cada personaje ve qué logros completó, en las fichas y en el panel', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(90_000)
  const { context, page, email, cookie } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  const owner = await newClient(playwright, { cookie })
  const created = await owner.post('/api/personajes', {
    data: { name: 'Kiwi', server: 'Draconiros', gender: 'm', breedId: 9 },
  })
  await owner.dispose()
  expect(created.status()).toBe(201)

  // Lin hace la misión en su guía.
  await page.goto(`/${quest.slug}`)
  await page.getByRole('button', { name: `Marcar «${quest.title}» como hecha` }).click()
  await expect(page.getByRole('button', { name: `Desmarcar «${quest.title}»` })).toBeVisible()

  await page.goto('/metalogros')
  const who = page.locator('.mt-who')
  await expect(who.locator('.ck-chip')).toHaveText('Lin')
  await expect(who.locator('.mt-sum__t')).toHaveText(/^1 de \d+ logros de misiones$/)
  await expect(page.getByText(LOCK)).toBeHidden()
  await expect(tile(page).locator('.mt-tile__t')).toHaveText('1 de 2 logros completos')

  // El panel sale ya marcado: el logro completo, el que va a medias y el que no cuenta aún.
  await tile(page).click()
  await expect(row(page, 'Un ciudadano modelo').locator('.mt-ck')).toHaveText('Completo')
  await expect(row(page, 'La ocasión hace al ladrón').locator('.mt-row')).toHaveText(
    '1 de 3 misiones hechas',
  )
  await expect(page.locator('#zona-panel .mt-zone .mt-sum__t')).toHaveText(
    '1 de 2 logros de misiones',
  )
  await expect(page.locator('#zona-panel .mt-note')).toHaveText(
    'Los que están en preparación no cuentan todavía.',
  )

  // Kiwi no ha hecho nada: con el panel abierto se van las marcas, también las de la ficha.
  await who.locator('.ck-chip').click()
  await page.getByRole('radio', { name: /Kiwi/ }).click()
  await expect(who.locator('.ck-chip')).toHaveText('Kiwi')
  await expect(who.locator('.mt-sum__t')).toHaveText(/^0 de \d+ logros de misiones$/)
  await expect(page.locator('#zona-panel :is(.mt-ck, .mt-row)')).toHaveCount(0)
  await expect(tile(page).locator('.mt-tile')).toHaveCount(0)

  // En el móvil, la lista de personajes cabe y se vuelve a Lin.
  await page.setViewportSize({ width: 390, height: 844 })
  await who.locator('.ck-chip').click()
  await noOverflow(page)
  await page.getByRole('radio', { name: /Lin/ }).click()
  await expect(row(page, 'Un ciudadano modelo').locator('.mt-ck')).toHaveText('Completo')
  await noOverflow(page)
  await context.close()
})

test('sin Premium, una línea con «Ver Premium», y la isla no se baja', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInBrowser(playwright, browser)
  await page.goto('/metalogros')
  const lock = page.locator('.mt-lock')
  await expect(lock).toHaveText(`${LOCK} Ver Premium`)
  await expect(lock.getByRole('link', { name: 'Ver Premium' })).toHaveAttribute('href', '/premium')
  // El candado va en trazo: sin su estilo sale relleno de negro.
  await expect(lock.locator('svg')).toHaveCSS('fill', 'none')
  // La cuenta ya está lista: lo de Premium habría llegado.
  await expect(page.locator('html[data-premium]')).toHaveCount(0)
  await page.waitForLoadState('networkidle')
  await expect(page.locator('.mt-who')).toBeHidden()
  await expect(page.locator('.mt-who > *')).toHaveCount(0)
  await tile(page).click()
  await expect(page.locator('#zona-panel .arow').first()).toBeVisible()
  await expect(page.locator('.mt-ck, .mt-row, .mt-tile, .mt-note')).toHaveCount(0)
  await context.close()
})

test('si el selector no se puede bajar, su hueco se quita y la cuenta queda en una línea', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(90_000)
  // Con el service worker puesto, la descarga podría no pasar por page.route.
  const member = await signedInBrowser(playwright, browser, { serviceWorkers: 'block' })
  const { context, page, email, cookie } = member
  await grantPremium(email)
  const owner = await newClient(playwright, { cookie })
  const created = await owner.post('/api/personajes', {
    data: { name: 'Kiwi', server: 'Draconiros', gender: 'm', breedId: 9 },
  })
  await owner.dispose()
  expect(created.status()).toBe(201)
  // Un despliegue nuevo ya no tiene el trozo de esta página (character-chip.ts).
  let missed = 0
  await page.route('**/_next/static/chunks/*.js', async (route) => {
    const response = await route.fetch()
    if (!(await response.text()).includes('ck-chip__n')) return route.fulfill({ response })
    missed += 1
    await route.fulfill({ status: 404, body: '' })
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/metalogros')
  const who = page.locator('.mt-who')
  await expect(who.locator('.mt-sum__t')).toBeVisible()
  await expect.poll(() => missed).toBeGreaterThan(0)
  await expect(who.locator('.ck-who')).toHaveCount(0)
  // Solo lo que mide la cuenta, sin nada reservado.
  const spare = () =>
    who.evaluate(
      (el) => el.clientHeight - el.querySelector('.mt-sum')!.getBoundingClientRect().height,
    )
  await expect.poll(spare).toBeLessThan(1)
  await context.close()
})
