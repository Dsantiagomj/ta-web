import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { signedInBrowser } from './fixtures/cuentas-personaje'
import { publish, removePublished } from './fixtures/cuentas-tablero'
import { seedChecklists } from './seed/checklists'
import { seedGuide } from './seed/guides'

// El tablero de anuncios (C1, DESIGN.md, Notice board) en un paso de checklist y en una guía. La
// semilla: la misión «Seis pies bajo tierra» (DofusDB 1976) está en el paso 1 del Nebuloso y tiene
// guía, así que un anuncio suyo sale en los dos sitios. Cada prueba busca en un servidor distinto:
// la base se comparte y un anuncio de otra prueba no puede contarse aquí.

const CHECKLIST = `/${seedChecklists.nebuloso.slug}`
const GUIDE = `/${seedGuide.slug}`
const QUEST = '1976'

const button = (page: Page) => page.locator('.tb-open:visible')
const panel = (page: Page) => page.getByRole('dialog', { name: 'Buscar gente' })

test.afterEach(({ playwright }) => removePublished(playwright))

/** El JavaScript que la página bajó hasta ahora, en KB de 1000 bytes, como lo cuenta Lighthouse. */
const scriptKb = (page: Page) =>
  page.evaluate(
    () =>
      (performance.getEntriesByType('resource') as PerformanceResourceTiming[])
        .filter(({ name }) => new URL(name).pathname.endsWith('.js'))
        .reduce((total, { transferSize }) => total + transferSize, 0) / 1000,
  )

test('sin cuenta el tablero no existe: ni botón, ni petición, ni su código', async ({ page }) => {
  const asked: string[] = []
  const code: Promise<string>[] = []
  page.on('request', (request) => asked.push(new URL(request.url()).pathname))
  page.on('response', (response) => {
    if (new URL(response.url()).pathname.endsWith('.js')) {
      code.push(response.text().catch(() => ''))
    }
  })
  for (const url of [CHECKLIST, GUIDE]) {
    await page.goto(url, { waitUntil: 'networkidle' })
    await expect(page.locator('[data-board-step], [data-board-guide]').first()).toBeAttached()
    await expect(page.locator('.tb-open')).toHaveCount(0)
  }
  expect(asked.filter((path) => path.startsWith('/api/tablero'))).toEqual([])
  const scripts = await Promise.all(code)
  expect(scripts.length).toBeGreaterThan(0)
  expect(scripts.filter((text) => text.includes('/api/tablero'))).toEqual([])
})

test('un miembro ve quién busca gente en el paso y en la guía, y el foco vuelve al botón', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(90_000)
  await publish(
    playwright,
    browser,
    { name: 'Kiwi', server: 'Brial', gender: 'm', breedId: 8 },
    { ref: QUEST, body: 'Voy esta noche a las nueve.' },
  )
  const { context, page } = await signedInBrowser(playwright, browser, {
    character: { name: 'Lin', server: 'Brial', gender: 'f', breedId: 4 },
  })
  await page.setViewportSize({ width: 1440, height: 900 })

  await page.goto(`${CHECKLIST}#paso-1`)
  await expect(button(page)).toHaveAccessibleName('Alguien busca gente para este paso')
  await button(page).click()
  await expect(panel(page)).toBeVisible()
  await expect(panel(page).getByRole('heading', { name: 'Buscar gente' })).toBeFocused()
  await expect(button(page)).toHaveAttribute('aria-expanded', 'true')
  const row = panel(page).locator('.tb-ad')
  await expect(row).toHaveCount(1)
  await expect(row).toContainText('Kiwi')
  await expect(row).toContainText(`Misión: ${seedGuide.title}`)
  await expect(row).toContainText('Voy esta noche a las nueve.')
  await expect(row).toContainText('Faltan 2')
  const { violations } = await new AxeBuilder({ page }).include('.tb-panel').analyze()
  expect(violations).toEqual([])

  // Los suyos: una cuenta gratis no publica, así que solo habla de responder.
  await panel(page).getByRole('button', { name: 'Los míos' }).click()
  await expect(panel(page)).toContainText('Aquí quedan los anuncios que respondas.')

  // Al elegir otro paso, el panel enseña los de ese.
  await page.locator('.ck-list a[data-pick="2"]').first().click()
  await expect(panel(page)).toContainText('Todavía nadie busca gente para este paso.')
  await expect(button(page)).toHaveAccessibleName('Buscar gente para este paso')
  await panel(page).getByRole('button', { name: 'Cerrar' }).focus()
  await page.keyboard.press('Escape')
  await expect(panel(page)).toBeHidden()
  await expect(button(page)).toBeFocused()

  await page.goto(GUIDE)
  await expect(button(page)).toHaveAccessibleName('Alguien busca gente para esta misión')
  await button(page).click()
  await expect(panel(page).locator('.tb-ad')).toHaveCount(1)
  await context.close()
})

test('en el móvil el panel sale encima de la hoja del paso y Escape vuelve a ella', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInBrowser(playwright, browser, {
    character: { name: 'Lin', server: 'Rafal', gender: 'f', breedId: 4 },
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${CHECKLIST}#paso-1`)
  await button(page).click()
  await expect(panel(page)).toBeVisible()
  await expect(panel(page)).toContainText('Todavía nadie busca gente para este paso.')
  await page.keyboard.press('Escape')
  await expect(panel(page)).toBeHidden()
  await expect(button(page)).toBeFocused()
  await context.close()
})

// Lighthouse mide sin cuenta (DESIGN.md, Performance budgets) y no ve este coste: aquí se suma lo que
// el tablero le añade a una página con sesión, comparándola con la misma sin `board` en /api/me.
for (const [name, url] of [
  ['la guía', GUIDE],
  ['la checklist', `${CHECKLIST}#paso-1`],
] as const) {
  test(`con sesión, en ${name} el botón añade 3 KB como mucho, y el panel, 15 al abrirlo`, async ({
    playwright,
    browser,
  }) => {
    const { context, page } = await signedInBrowser(playwright, browser)
    const cdp = await context.newCDPSession(page)
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
    await page.goto(url, { waitUntil: 'networkidle' })
    await expect(button(page)).toBeVisible()
    const withButton = await scriptKb(page)
    await button(page).click()
    await expect(panel(page)).toBeVisible()
    const withPanel = await scriptKb(page)

    await page.route('**/api/me', async (route) => {
      const response = await route.fetch()
      const { board: _board, ...me } = (await response.json()) as Record<string, unknown>
      await route.fulfill({ response, json: me })
    })
    await page.goto('about:blank')
    await page.goto(url, { waitUntil: 'networkidle' })
    await expect(page.locator('.acct-av').first()).toBeVisible()
    await expect(page.locator('.tb-open')).toHaveCount(0)
    const without = await scriptKb(page)

    expect(without).toBeGreaterThan(100)
    expect(withButton - without).toBeLessThanOrEqual(3)
    expect(withPanel - withButton).toBeLessThanOrEqual(15)
    await context.close()
  })
}
