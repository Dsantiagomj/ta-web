import { expect, test, type Page } from '@playwright/test'

import { newClient } from './fixtures/cuentas-api'
import { signedInBrowser } from './fixtures/cuentas-personaje'
import { grantPremium } from './fixtures/cuentas-premium'
import { seedGuide } from './seed/guides'

// Lo que completó cada personaje en /metalogros (Premium). En la semilla, «Un ciudadano modelo»
// pide solo «Esto hace aguas», y «La ocasión hace al ladrón», esa misión y dos más; «La gran
// biblioteca» está en preparación. La marca es la misma de las guías y las checklists.

const quest = seedGuide.prerequisite
const goal = (page: Page, name: string) =>
  page.locator('.wm-zone[data-on] .wm-goal', { hasText: name })
/** El círculo que marca un logro entero. */
const circle = (page: Page, name: string) => goal(page, name).locator('.mt-do')
const row = (page: Page) => page.locator('.wm-row[data-zone="astrub"]')
const noOverflow = (page: Page) =>
  expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
    .toBeLessThanOrEqual(0)

test('con Premium, cada personaje ve qué completó, en la lista, en el mapa y en la zona', async ({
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
  const who = page.locator('.play-now')
  await expect(who).toContainText('Juegas con Lin')
  await expect(who).toContainText('1 logro completo')
  await expect(row(page)).toContainText('1 de 2 completos')

  // La zona: el logro completo, el que va a medias y por qué el otro no cuenta aún.
  await row(page).click()
  await expect(page.locator('.wm-zone[data-on] .wm-zone__h .play-now')).toBeVisible()
  await expect(page.locator('.wm-zone[data-on] .mt-zone')).toHaveText('Lin lleva 1 de 2')
  await expect(circle(page, 'Un ciudadano modelo')).toHaveAttribute('aria-pressed', 'true')
  await expect(goal(page, 'La ocasión hace al ladrón')).toContainText('1 de 3 misiones hechas')
  await expect(page.locator('.wm-zone[data-on] .mt-note')).toHaveText(
    'Los que están en preparación no cuentan todavía.',
  )

  // Kiwi no ha hecho nada: se van las marcas, también las de la lista.
  await who.click()
  const select = page.getByRole('dialog', { name: '¿Con quién juegas?' })
  await select.getByRole('button', { name: /^Kiwi/ }).click()
  await expect(select).toBeHidden()
  await expect(who).toContainText('Juegas con Kiwi')
  await expect(page.locator('.mt-do[aria-pressed="true"]')).toHaveCount(0)
  await expect(page.locator('.wm-zone[data-on] .mt-zone')).toHaveText('Kiwi no ha empezado')

  // En el móvil, el selector cabe y se vuelve a Lin.
  await page.setViewportSize({ width: 390, height: 844 })
  await who.click()
  await noOverflow(page)
  await select.getByRole('button', { name: /^Lin/ }).click()
  await expect(circle(page, 'Un ciudadano modelo')).toHaveAttribute('aria-pressed', 'true')
  await noOverflow(page)
  await context.close()
})

test('con Premium, un logro se marca entero desde su zona, y su página lo sabe', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  await page.goto('/metalogros')
  await row(page).click()
  const name = 'La ocasión hace al ladrón'
  await circle(page, name).click()
  // Se queda en la lista: el círculo no abre el logro. Con sus misiones, el otro también sale completo.
  await expect(circle(page, name)).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.wm-zone[data-on] .mt-zone')).toHaveText('Zona completa')
  await page.getByRole('button', { name: 'Deshacer' }).click()
  await expect(circle(page, name)).toHaveAttribute('aria-pressed', 'false')
  await circle(page, name).click()
  await expect(circle(page, name)).toHaveAttribute('aria-pressed', 'true')

  await goal(page, name).getByRole('link').click()
  await expect(page.locator('.lo-quest[data-done]')).toHaveCount(3)
  await context.close()
})

test('con Premium, lo hecho se oculta en la zona, y la página del logro lo recuerda', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  await page.goto(`/${quest.slug}`)
  await page.getByRole('button', { name: `Marcar «${quest.title}» como hecha` }).click()
  await expect(page.getByRole('button', { name: `Desmarcar «${quest.title}»` })).toBeVisible()

  await page.goto('/metalogros')
  await row(page).click()
  const complete = goal(page, 'Un ciudadano modelo')
  const half = goal(page, 'La ocasión hace al ladrón')
  await expect(complete).toBeVisible()
  await page.getByRole('switch', { name: 'Ocultar los hechos' }).click()
  await expect(complete).toBeHidden()
  await expect(half).toBeVisible()

  // Su página ya llega con lo hecho fuera, y ahí mismo se vuelve a ver.
  await half.getByRole('link').click()
  const hide = page.getByRole('switch', { name: 'Ocultar las hechas' })
  await expect(hide).toHaveAttribute('aria-checked', 'true')
  const quests = page.locator('.lo-quest')
  await expect(quests.filter({ visible: true })).toHaveCount(2)
  await hide.click()
  await expect(quests.filter({ visible: true })).toHaveCount(3)
  await context.close()
})

test('el botón llega a un sitio guardado: el buscador no se mueve', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(90_000)
  // Con el service worker puesto, la descarga podría no pasar por page.route.
  const member = await signedInBrowser(playwright, browser, { serviceWorkers: 'block' })
  const { context, page, email } = member
  await grantPremium(email)
  let arrive = () => {}
  const held = new Promise<void>((resolve) => (arrive = resolve))
  let asked = 0
  await page.route('**/_next/static/chunks/*.js', async (route) => {
    const response = await route.fetch()
    if ((await response.text()).includes('no ha empezado')) {
      asked += 1
      await held
    }
    await route.fulfill({ response })
  })
  await page.goto('/metalogros')
  await expect.poll(() => asked).toBeGreaterThan(0)
  await page.evaluate(() => document.fonts.ready)
  const top = () => page.locator('.wm__find').evaluate((el) => el.getBoundingClientRect().top)
  const before = await top()
  await expect(page.locator('.play-now')).toHaveCount(0)
  arrive()
  await expect(page.locator('.play-now')).toBeVisible()
  expect(Math.abs((await top()) - before)).toBeLessThan(1)
  await context.close()
})

test('sin Premium no se ve nada de ello, ni se ofrece, y la isla no se baja', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInBrowser(playwright, browser)
  await page.goto('/metalogros')
  // La cuenta ya está lista: lo de Premium habría llegado.
  await expect(page.locator('html[data-premium]')).toHaveCount(0)
  await page.waitForLoadState('networkidle')
  await expect(page.locator('.mt-who')).toBeHidden()
  await expect(page.locator('main').getByText('Premium')).toHaveCount(0)
  await row(page).click()
  await expect(goal(page, 'Un ciudadano modelo')).toBeVisible()
  await expect(page.locator('.play-now, .mt-do, .mt-goal, .mt-zone, .mt-note')).toHaveCount(0)
  await context.close()
})
