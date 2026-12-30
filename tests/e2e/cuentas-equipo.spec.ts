import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { premiumWithTeam, TEAM_MATE } from './fixtures/cuentas-equipo'
import { signedInBrowser } from './fixtures/cuentas-personaje'
import { grantPremium } from './fixtures/cuentas-premium'
import { still } from './fixtures/still'
import { seedDofus } from './seed/dofus-guides'
import { seedGuide } from './seed/guides'

// Mi equipo (PREM-9, DESIGN.md, Team): con Premium y dos personajes, la guía de Dofus, el logro y la
// guía de la misión dicen qué hizo cada uno y dejan marcarlo por él. La semilla: «Seis pies
// bajo tierra» (DofusDB 1976), una fila del Dofus Ocre y la segunda misión del logro «La ocasión hace
// al ladrón».

const GUIDE = `/${seedGuide.slug}`
const ACHIEVEMENT = `/${seedGuide.achievement.slug}`
const DOFUS = `/${seedDofus.ocre.slug}`
const TITLE = seedGuide.title

/** Su fila en el Ocre: la misión sale también, con otro título, en otra parada. */
const row = (page: Page) =>
  page.locator('.dquest').filter({
    has: page.locator('.dquest__name:not(.dquest__name--many)').getByText(TITLE, { exact: true }),
  })
const check = (page: Page) => row(page).locator('.dquest__ck')

const group = (page: Page) => page.getByRole('group', { name: 'Tus otros personajes en Tal Kasha' })
const picker = (page: Page) => page.getByRole('dialog', { name: '¿Con quién juegas?' })
const strip = (page: Page) => page.getByRole('button', { name: /^Juegas con / })
const toast = (page: Page) => page.locator('.toast[data-visible]')
const undone = { name: 'Nara: sin hacer. Marcar como hecha' }

test('en la guía de la misión, la fila bajo «Hecha» marca para otro personaje del servidor', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(90_000)
  const { context, page } = await premiumWithTeam(playwright, browser, [TEAM_MATE])
  await page.goto(GUIDE)
  // Kiwi juega en otro servidor: no sale aquí, sino en «¿Con quién juegas?».
  await expect(group(page).getByRole('button')).toHaveCount(1)
  await group(page).getByRole('button', undone).click()
  await expect(group(page).getByRole('button', { name: 'Nara: hecha. Desmarcar' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(toast(page)).toContainText(`«${TITLE}» hecha para Nara`)
  // Su propio control, el del personaje activo, no se movió.
  await expect(page.getByRole('button', { name: `Marcar «${TITLE}» como hecha` })).toHaveAttribute(
    'aria-pressed',
    'false',
  )

  // «Deshacer» lo desmarca en la cuenta, y recargar lo confirma.
  const saved = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/progress') && response.request().method() === 'POST',
  )
  await toast(page).getByRole('button', { name: 'Deshacer' }).click()
  await expect(group(page).getByRole('button', undone)).toBeVisible()
  // La fila cambia antes de que conteste el servidor: se recarga cuando ya lo guardó.
  expect((await saved).ok()).toBe(true)
  await page.reload()
  await expect(group(page).getByRole('button', undone)).toBeVisible()
  await context.close()
})

test('«¿Con quién juegas?» cambia de personaje y marca para todo el equipo de un servidor', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(90_000)
  const { context, page } = await premiumWithTeam(playwright, browser, [TEAM_MATE])
  await page.goto(GUIDE)
  await expect(strip(page)).toHaveAccessibleName('Juegas con Lin, Tal Kasha, sin hacer. Cambiar')

  // Otro personaje, en otro servidor: la página entera pasa a él.
  await strip(page).click()
  await picker(page).getByRole('button', { name: 'Kiwi, sin hacer' }).click()
  await expect(strip(page)).toHaveAccessibleName('Juegas con Kiwi, Draconiros, sin hacer. Cambiar')
  await expect(picker(page)).toBeVisible()
  await expect(group(page)).toHaveCount(0)

  // Todo el equipo: sale en el servidor multicuenta y no en Draconiros, donde se juega con uno.
  await expect(picker(page).getByRole('button', { name: /^Todo el equipo de/ })).toHaveCount(1)
  await picker(page)
    .getByRole('button', { name: /^Todo el equipo de Tal Kasha/ })
    .click()
  await expect(strip(page)).toContainText('Faltan 2')
  const saved = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/progress') && response.request().method() === 'POST',
  )
  await picker(page).getByRole('button', { name: 'Marcar para todo el equipo' }).click()
  await expect(strip(page)).toContainText('Todos la hicieron')
  await expect(toast(page)).toContainText(`«${TITLE}» hecha para todo el equipo`)
  expect((await saved).ok()).toBe(true)

  // Escape cierra y el foco vuelve a la fila de caras.
  await page.keyboard.press('Escape')
  await expect(picker(page)).toBeHidden()
  await expect(strip(page)).toBeFocused()

  // Se recuerda, y cada personaje la tiene en su cuenta.
  await page.reload()
  await expect(strip(page)).toContainText('Todos la hicieron')
  await strip(page).click()
  await expect(picker(page).getByRole('button', { name: 'Nara, hecha' })).toBeVisible()
  await expect(picker(page).getByRole('button', { name: 'Kiwi, sin hacer' })).toBeVisible()
  await context.close()
})

// ---------- el logro (docs/agents/design/achievements-dofus.md, Achievement progress) ----------

const mission = (page: Page) => page.locator('.lo-quest').nth(1)
const missing = (page: Page) => mission(page).locator('.lo-quest__team')
const answered = (page: Page) =>
  page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/progress') && response.request().method() === 'POST',
  )

test('en el logro, con todo el equipo: quién falta en cada misión, su menú y la marca de una vez', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(90_000)
  const { context, page } = await premiumWithTeam(playwright, browser, [TEAM_MATE])
  await page.goto(ACHIEVEMENT)
  await expect(strip(page)).toHaveAccessibleName(
    'Juegas con Lin, Tal Kasha, 0 de 3 misiones. Cambiar',
  )
  // Con uno solo, las filas no hablan del equipo.
  await expect(missing(page)).toHaveCount(0)

  await strip(page).click()
  await picker(page)
    .getByRole('button', { name: /^Todo el equipo de Tal Kasha/ })
    .click()
  await page.keyboard.press('Escape')
  await expect(missing(page)).toContainText('Faltan 2')

  // El menú de la misión marca a cada uno, y el foco vuelve a su botón.
  await missing(page).click()
  const menu = page.getByRole('dialog', { name: `Quién hizo «${TITLE}»` })
  const saved = answered(page)
  await menu.getByRole('button', undone).click()
  await expect(missing(page)).toContainText('Falta 1')
  await expect(toast(page)).toContainText(`«${TITLE}» hecha para Nara`)
  expect((await saved).ok()).toBe(true)
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
  await expect(missing(page)).toBeFocused()

  // El círculo, a quien le falta.
  await mission(page)
    .getByRole('button', { name: `Marcar «${TITLE}» para los que faltan` })
    .click()
  await expect(missing(page)).toContainText('Todos')
  await expect(toast(page)).toContainText(`«${TITLE}» hecha para Lin`)
  await expect(page.getByRole('link', { name: 'Seguir con la misión 1' })).toBeVisible()

  // Y todas a la vez, para todos: queda guardado en la cuenta de cada uno.
  const all = answered(page)
  await page.locator('.lo__every').click()
  await expect(page.locator('.lo-quest[data-done]')).toHaveCount(3)
  await expect(strip(page)).toContainText('Todos lo tienen')
  expect((await all).ok()).toBe(true)
  await page.reload()
  await expect(strip(page)).toContainText('Todos lo tienen')
  await expect(page.locator('.lo-quest[data-done]')).toHaveCount(3)
  await context.close()
})

for (const [name, width] of [
  ['escritorio', 1440],
  ['móvil', 390],
] as const) {
  test(`el logro con todo el equipo pasa axe y no se mueve al llegar: ${name}`, async ({
    playwright,
    browser,
  }) => {
    test.setTimeout(90_000)
    const { context, page } = await premiumWithTeam(playwright, browser, [TEAM_MATE])
    await page.setViewportSize({ width, height: 900 })
    await page.goto(ACHIEVEMENT)
    // Empezado: «Empezar» pasa a «Seguir con la misión 1», que es más largo.
    await mission(page).locator('.lq-done').click()
    await strip(page).click()
    await picker(page)
      .getByRole('button', { name: /^Todo el equipo de Tal Kasha/ })
      .click()
    await expect(missing(page)).toContainText('Falta 1')
    await page.addInitScript(() => {
      const shifts: number[] = []
      Object.assign(window, { shifts })
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          shifts.push((entry as PerformanceEntry & { value: number }).value)
        }
      }).observe({ type: 'layout-shift', buffered: true })
    })
    await page.reload()
    await expect(missing(page)).toContainText('Falta 1')
    await page.waitForLoadState('networkidle')
    const shifts = await page.evaluate(() => (window as unknown as { shifts: number[] }).shifts)
    expect(shifts.reduce((a, b) => a + b, 0)).toBeLessThan(0.02)

    await missing(page).click()
    await expect(page.getByRole('dialog', { name: `Quién hizo «${TITLE}»` })).toBeVisible()
    await still(page)
    const axe = await new AxeBuilder({ page })
      .include('.lo')
      .include('.tm-pop')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect(axe.violations).toEqual([])
    await context.close()
  })
}

// ---------- la guía ----------

for (const [name, width] of [
  ['escritorio', 1440],
  ['móvil', 390],
] as const) {
  test(`«¿Con quién juegas?» pasa axe y no mueve la página al llegar: ${name}`, async ({
    playwright,
    browser,
  }) => {
    test.setTimeout(90_000)
    const { context, page } = await premiumWithTeam(playwright, browser, [TEAM_MATE])
    await page.setViewportSize({ width, height: 900 })
    await page.goto(GUIDE)
    await expect(strip(page)).toBeVisible()
    // Ya con los personajes apuntados, la cabecera guarda el sitio de las caras (data-team).
    await page.addInitScript(() => {
      const seen = new Set<number>()
      Object.assign(window, { heights: seen })
      const measure = () => {
        const acts = document.querySelector<HTMLElement>('.qhead__acts')
        if (acts) seen.add(acts.offsetHeight)
        requestAnimationFrame(measure)
      }
      measure()
    })
    await page.reload()
    await expect(strip(page)).toBeVisible()
    await page.waitForLoadState('networkidle')
    const heights = await page.evaluate(() => [
      ...(window as unknown as { heights: Set<number> }).heights,
    ])
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThanOrEqual(1)

    await strip(page).click()
    await expect(picker(page)).toBeVisible()
    await still(page)
    const axe = await new AxeBuilder({ page })
      .include('.play')
      .include('.play-now')
      .include('.fin .qd')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect(axe.violations).toEqual([])
    await context.close()
  })
}

// ---------- la guía de un Dofus (docs/agents/design/achievements-dofus.md, Guide page) ----------

test('en la guía de un Dofus, con todo el equipo: una misión se marca para quien la debe', async ({
  playwright,
  browser,
}) => {
  test.setTimeout(90_000)
  const { context, page } = await premiumWithTeam(playwright, browser, [TEAM_MATE])
  await page.goto(DOFUS)
  await expect(strip(page)).toHaveAccessibleName(/^Juegas con Lin, 0 de \d+ misiones/)
  await check(page).click()
  await expect(check(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(toast(page)).toContainText(`«${TITLE}» hecha para Lin`)

  // Elegir a todo el equipo cierra el selector, y la misión vuelve a estar por hacer: falta Nara.
  await strip(page).click()
  await picker(page)
    .getByRole('button', { name: /^Todo el equipo de Tal Kasha/ })
    .click()
  await expect(picker(page)).toBeHidden()
  await expect(strip(page)).toHaveAccessibleName(/^Juegas con Todo el equipo, \d+ % entre los 2/)
  await expect(check(page)).toHaveAttribute('aria-pressed', 'false')
  await expect(check(page)).toHaveAccessibleName(/La hicieron 1 de 2$/)

  await still(page)
  const axe = await new AxeBuilder({ page })
    .include('.dguide')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(axe.violations).toEqual([])

  const saved = answered(page)
  await check(page).click()
  await expect(check(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(toast(page)).toContainText(`«${TITLE}» hecha para Nara`)
  expect((await saved).ok()).toBe(true)
  await page.reload()
  await expect(check(page)).toHaveAttribute('aria-pressed', 'true')
  await context.close()
})

test('con cuenta gratis no hay caras ni nada que marcar', async ({ playwright, browser }) => {
  const { context, page } = await signedInBrowser(playwright, browser)
  await page.goto(DOFUS)
  await expect(row(page)).toBeVisible()
  await page.waitForLoadState('networkidle')
  await expect(page.locator('.dquest__ck, .dwho__b')).toHaveCount(0)
  await page.goto(ACHIEVEMENT)
  await page.waitForLoadState('networkidle')
  await expect(page.locator('.play-now, .lo-quest__team, .lo-pin__who')).toHaveCount(0)
  await page.goto(GUIDE)
  await page.waitForLoadState('networkidle')
  await expect(page.locator('.play-now, .play-change')).toHaveCount(0)
  await context.close()
})

test('con un solo personaje, Premium marca pero no hay a quién cambiar', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInBrowser(playwright, browser)
  await grantPremium(email)
  await page.goto(DOFUS)
  await expect(check(page)).toBeVisible()
  await page.waitForLoadState('networkidle')
  await expect(page.locator('.dwho__b')).toBeDisabled()
  await page.goto(ACHIEVEMENT)
  await expect(mission(page).locator('.lq-done')).toBeVisible()
  await page.waitForLoadState('networkidle')
  await expect(page.locator('.play-now, .lo-quest__team, .tm-row')).toHaveCount(0)
  await page.goto(GUIDE)
  await page.waitForLoadState('networkidle')
  await expect(page.locator('.play-now, .play-change')).toHaveCount(0)
  await context.close()
})
