import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { STATE_KEY } from '../../src/lib/progress-sync/queue'
import { signedInBrowser } from './fixtures/cuentas-personaje'
import { grantPremium } from './fixtures/cuentas-premium'
import { indexChecklists } from './seed/checklists-index'
import { E2E_PANEL_USER_12, E2E_PANEL_USER_13, E2E_PANEL_USER_15 } from './seed/guides'

// El contador de almas del Ocre (PREM-6; DESIGN.md, Souls checklist, Counter) contra el servidor
// con las cuentas encendidas. El Ocre de pruebas solo se ve en la vista previa del panel (su ficha
// publicada sigue En preparación), así que el miembro entra además al panel. Cada prueba, con su
// propia cuenta: dos entradas a la vez con la misma se borran la sesión (seed/guides.ts).
const ocre = indexChecklists.legacy
const LASPONJA = 'Mob Lasponja'

async function openOcre(page: Page, account: { email: string; password: string }) {
  const login = await page.request.post('/api/users/login', { data: account })
  expect(login.ok()).toBe(true)
  await page.goto(`/vista-previa?slug=${ocre.slug}`)
  await expect(page).toHaveURL(new RegExp(`/vista-previa/${ocre.slug}(#.*)?$`))
  // La isla está lista cuando suelta las casillas.
  await expect(page.locator('[data-sl-own]').first()).toBeEnabled()
  // Lo marcado antes de que la cuenta se ate a este navegador se ofrece para importar, y ese
  // diálogo tapa la página.
  await page.waitForFunction(
    (key) => JSON.parse(localStorage.getItem(key) ?? '{}').profile,
    STATE_KEY,
  )
}

// Cada alma sale en las dos vistas (por etapa y por región): se mira la que se ve.
const card = (page: Page) =>
  page.locator('[data-sl-panel]:visible .sl-soul:visible', { hasText: LASPONJA })
const counter = (page: Page) => card(page).getByRole('group', { name: `Piedras de ${LASPONJA}` })
const more = (page: Page) =>
  card(page).getByRole('button', { name: `Una piedra más de ${LASPONJA}` })
const less = (page: Page) =>
  card(page).getByRole('button', { name: `Una piedra menos de ${LASPONJA}` })

test('con Premium: cuenta las almas hacia arriba y hacia abajo, sigue al volver y con una vuelve a la casilla', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  await openOcre(page, E2E_PANEL_USER_12)

  // Sin tenerla, solo la casilla: marcarla es tener una.
  await expect(counter(page)).toHaveCount(0)
  await card(page).getByRole('checkbox').check()
  await expect(counter(page)).toBeVisible()
  await expect(counter(page).locator('output')).toHaveText('1')

  await more(page).click()
  await more(page).click()
  await expect(counter(page).locator('output')).toHaveText('3')
  await less(page).click()
  await expect(counter(page).locator('output')).toHaveText('2')
  // Tocar los botones no desmarca la tarjeta.
  await expect(card(page).getByRole('checkbox')).toBeChecked()

  // El contador pasa axe (contraste y nombres de los botones).
  // Desde arriba de la página: un botón a medias bajo la barra fija cuenta como demasiado pequeño.
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
      .every((a) => a.playState !== 'running'),
  )
  const axe = await new AxeBuilder({ page })
    .include('.sl-win')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(axe.violations).toEqual([])

  await page.reload()
  await expect(page.locator('[data-sl-own]').first()).toBeEnabled()
  await expect(counter(page).locator('output')).toHaveText('2')

  await less(page).click()
  await less(page).click()
  await expect(counter(page)).toHaveCount(0)
  await expect(card(page).getByRole('checkbox')).not.toBeChecked()
  await context.close()
})

test('con cuenta gratis: una línea con candado y la casilla de siempre, sin contador', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInBrowser(playwright, browser)
  await openOcre(page, E2E_PANEL_USER_13)

  const line = page.locator('[data-sl-lock]')
  await expect(line).toHaveCount(1)
  await expect(line).toContainText(
    'Con Premium llevas la cuenta de cuántas almas tienes de cada una y las ves por región.',
  )
  await expect(line.getByRole('link', { name: 'Ver Premium' })).toHaveAttribute('href', '/premium')

  await card(page).getByRole('checkbox').check()
  await expect(card(page).getByRole('checkbox')).toBeChecked()
  await expect(counter(page)).toHaveCount(0)
  await expect(page.locator('[data-sl-step]')).toHaveCount(0)
  await context.close()
})

// «Encima del juego» en el Ocre (ocre-encima-region S1; DESIGN.md, Game overlay, Ocre): la ventana
// lee las almas de la página y pulsa sus controles.
test('con Premium: el Ocre encima del juego, en filas, y lo que se marca allí sale en la página', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  await openOcre(page, E2E_PANEL_USER_15)

  // Chromium tiene Document Picture-in-Picture: la ventana llega como otra página.
  const [overlay] = await Promise.all([
    context.waitForEvent('page'),
    page
      .getByRole('button', { name: 'Abrir las almas en una ventana pequeña encima del juego' })
      .click(),
  ])
  const title = overlay.locator('.ov__title')
  await expect(title).toHaveText('Etapa 1 · Jefes')
  await expect(overlay.locator('.ovo-count')).toHaveText('0 de 1 almas')
  await expect(overlay.locator('.ovo-row')).toHaveText([/Mob Lasponja.*Castillo de Arena/])

  // La casilla marca en la página; con Premium sale el contador, que cuenta en la página.
  await overlay.getByRole('checkbox', { name: `Tengo el alma de ${LASPONJA}` }).click()
  await expect(card(page).getByRole('checkbox')).toBeChecked()
  await expect(overlay.locator('.ovo-count')).toHaveText('1 de 1 almas')
  await overlay.getByRole('button', { name: `Una piedra más de ${LASPONJA}` }).click()
  await expect(counter(page).locator('output')).toHaveText('2')
  await expect(overlay.locator('.ovo-cnt output')).toHaveText('2')

  // ‹ › cambian la etapa de la ventana, no la de la página.
  await overlay.getByRole('button', { name: 'Etapa siguiente' }).click()
  await expect(title).toHaveText('Etapa 2 · Archis')
  await expect(overlay.locator('.ovo-nav small')).toHaveText('Etapa 2 de 2')
  await expect(page.locator('[data-sl-view="stage"] [data-sl-panel="1"]')).toBeVisible()

  // Los ajustes del Ocre son los de la página: «Por región» la cambia también.
  await overlay.getByRole('button', { name: 'Ajustes de la ventana' }).click()
  await overlay.locator('.ovset label', { hasText: 'Por región' }).click()
  await expect(page.getByRole('button', { name: /^Por región/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await overlay.keyboard.press('Escape')
  await expect(title).toHaveText('Astrub')
  await expect(overlay.locator('.ovo-group')).toHaveCount(2)
  await expect(overlay.locator('.ovo-group').first()).toContainText('Castillo de Arena')

  // La lupa lleva al alma, en su región.
  await overlay.getByRole('button', { name: 'Buscar un alma' }).click()
  await overlay.keyboard.type('pikopi')
  await overlay.keyboard.press('Enter')
  await expect(title).toHaveText('Amakna')
  await expect(overlay.locator('.ovo-row[data-flash]')).toContainText('Pikopi')

  const axe = await new AxeBuilder({ page: overlay })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(axe.violations).toEqual([])
  await context.close()
})
