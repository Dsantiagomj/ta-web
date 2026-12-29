import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { newClient } from './fixtures/cuentas-api'
import { signedInBrowser } from './fixtures/cuentas-personaje'
import { doFirstStep, grantPremium } from './fixtures/cuentas-premium'
import { publish, removePublished } from './fixtures/cuentas-tablero'
import { formatDefects, lintLayout } from './layout-lint'
import { seedGuide } from './seed/guides'

// «Resumen», la primera pestaña de /cuenta: con una cuenta nueva y con algo que contestar. Lo que
// dice cada fila está en tests/unit/resumen-rows.test.ts.
/** La misión de la guía de la semilla. */
const QUEST = '1976'

const card = (page: Page, name: string) => page.getByRole('region', { name, exact: true })

test.afterEach(async ({ playwright }) => removePublished(playwright))

test('una cuenta nueva ve por dónde empezar, y Perfil está a un clic', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInBrowser(playwright, browser)
  await page.goto('/cuenta')
  await expect(card(page, 'Pendiente de ti')).toContainText('Todo al día.')
  const start = {
    Tablero: '/tablero',
    'Intercambio de almas': '/intercambios',
    Grupos: '/checklists',
  }
  for (const [name, href] of Object.entries(start)) {
    await expect(card(page, name).getByRole('link')).toHaveAttribute('href', href)
  }
  await expect(card(page, 'Guías guardadas').getByRole('link')).toHaveText('Ver Premium')

  const tabs = page.getByRole('navigation', { name: 'Secciones de tu cuenta' })
  await expect(tabs.locator('[aria-current="page"]')).toHaveText('Resumen')
  await tabs.getByRole('link', { name: 'Perfil' }).click()
  await expect(page).toHaveURL(/\/cuenta\/perfil$/)
  await expect(page.getByLabel('Nombre visible')).toBeVisible()

  // Quien vuelve de vincular una cuenta sin lograrlo lo lee en Perfil.
  await page.goto('/cuenta?error=access_denied')
  await expect(page).toHaveURL(/\/cuenta\/perfil\?error=access_denied$/)
  await context.close()
})

test('quien le contestó en el tablero sale en «Pendiente de ti» hasta que abre la conversación', async ({
  playwright,
  browser,
}) => {
  const character = { name: 'Kiwi', server: 'Draconiros', gender: 'm', breedId: 8 }
  const { id, cookie } = await publish(playwright, browser, character, {
    ref: QUEST,
  })
  const {
    context,
    page,
    email,
    cookie: mine,
  } = await signedInBrowser(playwright, browser, {
    character: { name: 'Lin', server: 'Draconiros', gender: 'f', breedId: 4 },
  })
  await grantPremium(email)
  const say = async (who: string, body: string) => {
    const client = await newClient(playwright, { cookie: who })
    const sent = await client.post(`/api/tablero/${id}/mensajes`, {
      // El nivel lo pide la primera respuesta de un personaje.
      data: { body, ...(who === mine && { level: 200 }) },
    })
    expect(sent.ok(), body).toBe(true)
    await client.dispose()
  }
  await say(mine, 'Yo voy.')
  await say(cookie, 'Perfecto, a las nueve.')

  await page.goto('/cuenta')
  const pending = card(page, 'Pendiente de ti')
  const row = pending.getByRole('listitem')
  await expect(row).toHaveCount(1)
  await expect(row).toContainText(`Kiwi te contestó en ${seedGuide.title}`)
  await expect(card(page, 'Tablero')).toContainText('Le escribiste a Kiwi')
  const { violations } = await new AxeBuilder({ page }).include('main').analyze()
  expect(violations).toEqual([])
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    const defects = await lintLayout(page)
    expect(defects, formatDefects(defects)).toEqual([])
  }

  await row.getByRole('link', { name: /^Responder/ }).click()
  await expect(page.getByText('Perfecto, a las nueve.')).toBeVisible()
  await expect
    .poll(async () => {
      await page.goto('/cuenta')
      return pending.textContent()
    })
    .toContain('Todo al día.')
  await context.close()
})

test('las aventuras dicen el porcentaje a todos y el paso exacto solo con Premium', async ({
  playwright,
  browser,
}) => {
  const { context, page, email, cookie } = await signedInBrowser(playwright, browser)
  await page.goto('/cuenta')
  await expect(page.getByRole('heading', { name: '¿Por dónde empieza Lin?' })).toBeVisible()

  await doFirstStep(email, 'checklist-dofus-de-los-hielos')
  const adventures = card(page, 'Las aventuras de Lin')
  const story = adventures.getByRole('link', { name: /^Dofus de los Hielos/ })
  const html = await (await page.goto('/cuenta'))!.text()
  await expect(story).toContainText(/[\d,]+\s% hecho/)
  await expect(story).toContainText('Seguir')
  await expect(story).not.toContainText('paso')
  // Ni en lo que se ve ni en lo que viaja con la página.
  expect(html).not.toContain('#paso-')
  expect(html).not.toMatch(/\\?"step\\?":/)

  await grantPremium(email)
  const owner = await newClient(playwright, { cookie })
  const created = await owner.post('/api/personajes', {
    data: { name: 'Kiwi', server: 'Tal Kasha', gender: 'm', breedId: 8 },
  })
  expect(created.status()).toBe(201)
  await owner.dispose()
  await page.reload()
  await expect(story).toContainText('Seguir en el paso 2')
  await expect(story).toHaveAttribute('href', '/checklist-dofus-de-los-hielos#paso-2')

  // Con otro personaje, las suyas: el cambio llega sin recargar. Lo hace el botón de la cuenta.
  await expect(page.getByRole('button', { name: /^Tu cuenta:/ })).toBeVisible()
  await page.getByRole('button', { name: /^Jugar con Kiwi/ }).click()
  await expect(page.getByRole('heading', { name: '¿Por dónde empieza Kiwi?' })).toBeVisible()
  await context.close()
})
