import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { signedInBrowser } from './fixtures/cuentas-personaje'
import { grantPremium } from './fixtures/cuentas-premium'
import { openHome, wakeHome } from './fixtures/portada'

// La portada con las cuentas encendidas: las herramientas de Premium, el tablero, los
// intercambios, Premium y «Crea tu personaje». Sin ellas, tests/e2e/inicio.spec.ts.

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
const tools = (page: Page) => page.getByRole('region', { name: 'Herramientas para jugar' })
const signUp = (page: Page) => page.getByRole('region', { name: 'Crea tu personaje' })

const start = async (page: Page) => {
  await openHome(page)
  await tools(page).scrollIntoViewIfNeeded()
  await expect(tools(page)).toHaveAttribute('data-started', '')
}

test('las herramientas pasan solas hasta «Pausar», y elegir una la deja puesta', async ({
  page,
}) => {
  await start(page)
  const section = tools(page)
  const tabs = section.getByRole('tab')
  await expect(tabs).toHaveText([
    /^Planificador/,
    /^Juegos/,
    /^Tablero/,
    /^Encima del juego/,
    /^Intercambio de almas/,
    /^Importar desde Dofus/,
  ])
  await section.getByRole('button', { name: 'Pausar' }).click()
  await expect(section.getByRole('button', { name: 'Reproducir' })).toBeVisible()

  await tabs.nth(2).click()
  const board = section.getByRole('tabpanel', { name: /^Tablero/ })
  await expect(board.getByRole('link', { name: 'Ver el tablero' })).toHaveAttribute(
    'href',
    '/tablero',
  )
  await page.keyboard.press('ArrowDown')
  await expect(tabs.nth(3)).toBeFocused()
  await expect(section.getByRole('tabpanel', { name: /^Encima del juego/ })).toBeVisible()
  await expect(board).toBeHidden()
})

test('una carta del hero abre su herramienta, también antes de que las pestañas respondan', async ({
  page,
}) => {
  await openHome(page)
  const card = (name: RegExp) =>
    page.getByRole('navigation', { name: '¿Por dónde empiezas?' }).getByRole('link', { name })
  await page.getByRole('link', { name: 'Mira todo lo que hay' }).click()
  await card(/^Tablero/).click()
  await expect(tools(page).getByRole('tabpanel', { name: /^Tablero/ })).toBeInViewport()
  await expect(tools(page).getByRole('button', { name: 'Reproducir' })).toBeVisible()
  // La bajada es suave: el clic siguiente espera a que acabe, como quien ya ve su sitio.
  const settled = async () => {
    const top = () => page.evaluate(() => scrollY)
    await expect
      .poll(async () => {
        const before = await top()
        await page.waitForTimeout(100)
        return (await top()) - before
      })
      .toBe(0)
  }
  await settled()

  // Con las pestañas ya en marcha, la segunda también, y pulsar otra vez la misma.
  for (const name of [/^Importar/, /^Intercambio/, /^Importar/]) {
    await card(name).click()
    await expect(tools(page).getByRole('tabpanel', { name })).toBeInViewport()
    await settled()
  }
})

for (const [width, height] of [
  [1440, 900],
  [390, 844],
]) {
  test(`a ${width}px, elegida una carta, un botón vuelve a todas`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await openHome(page)
    const cards = page.getByRole('navigation', { name: '¿Por dónde empiezas?' }).getByRole('link')
    const back = page.getByRole('link', { name: 'Volver a las cartas' })
    // Con el hero a la vista no sale: están las cartas.
    await expect(back).not.toBeInViewport()
    await page.getByRole('heading', { name: 'Todas las guías' }).first().scrollIntoViewIfNeeded()
    await expect(back).toBeInViewport({ ratio: 1 })
    if (width === 390) {
      // En el móvil va encima de la taza del Ko-fi: a la izquierda tapaba «Abrir la checklist».
      const box = (await back.boundingBox())!
      expect(box.x).toBeGreaterThan(width - 80)
      expect(box.width).toBe(box.height)
    }
    await back.click()
    await expect(page.getByRole('heading', { name: '¿Por dónde empiezas?' })).toBeInViewport()
    for (const card of await cards.all()) await expect(card).toBeInViewport({ ratio: 0.9 })
    await expect(back).not.toBeInViewport()
    // Y al llegar al pie se queda en la portada: allí está «Volver arriba».
    await page.getByRole('link', { name: 'Volver arriba' }).scrollIntoViewIfNeeded()
    const footer = (await page.getByRole('contentinfo').boundingBox())!
    const button = (await back.boundingBox())!
    expect(button.y + button.height).toBeLessThanOrEqual(footer.y)
  })
}

test('la ventana «Encima del juego» de muestra se usa: avanza y termina la misión', async ({
  page,
}) => {
  await start(page)
  const section = tools(page)
  await section.getByRole('tab', { name: /^Encima del juego/ }).click()
  const overlay = section.getByRole('tabpanel', { name: /^Encima del juego/ })
  const next = overlay.getByRole('button', { name: 'Siguiente' })
  const finish = overlay.getByRole('button', { name: 'Marcar como hecha' })
  await expect(async () => {
    if (await next.isVisible()) await next.click()
    await expect(finish).toBeVisible({ timeout: 200 })
  }).toPass()
  await finish.click()
  await expect(overlay.getByRole('button', { name: 'Hecha · deshacer' })).toBeVisible()
})

test('sin sesión se elige la clase; con Premium cambian los enlaces y no se pide la cuenta', async ({
  playwright,
  browser,
  page,
}) => {
  await start(page)
  await signUp(page).getByRole('radio', { name: 'Xelor, mujer' }).check({ force: true })
  await expect(signUp(page).getByRole('link', { name: 'Crear cuenta gratis' })).toBeVisible()
  await tools(page)
    .getByRole('tab', { name: /^Importar/ })
    .click()
  await expect(tools(page).getByRole('link', { name: 'Ver Premium' })).toBeVisible()

  const member = await signedInBrowser(playwright, browser)
  await grantPremium(member.email)
  // /api/me deja la pista de Premium para la carga siguiente.
  await member.page.goto('/')
  await expect(member.page.locator('html[data-premium]')).toHaveCount(1)
  await start(member.page)
  await expect(signUp(member.page)).toBeHidden()
  await tools(member.page)
    .getByRole('tab', { name: /^Importar/ })
    .click()
  await expect(
    tools(member.page).getByRole('link', { name: 'Importar mis misiones' }),
  ).toHaveAttribute('href', '/cuenta/importar')
  await expect(tools(member.page).getByRole('link', { name: 'Ver Premium' })).toBeHidden()
  await member.context.close()
})

for (const mode of ['dark', 'light']) {
  test(`la portada entera pasa axe (WCAG 2.2 AA) en modo ${mode}`, async ({ page, context }) => {
    await context.addCookies([{ name: 'ta-mode', value: mode, url: 'http://localhost' }])
    await openHome(page)
    await expect(page.locator('html')).toHaveAttribute('data-mode', mode)
    await wakeHome(page)
    const results = await new AxeBuilder({ page }).include('main').withTags(WCAG).analyze()
    expect(
      results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map((n) => n.target) })),
    ).toEqual([])
  })
}

for (const width of [390, 768, 1024, 1440, 2560]) {
  test(`a ${width}px la portada con todo no se sale de la página`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await start(page)
    const tabs = tools(page).getByRole('tab')
    for (let i = 0; i < (await tabs.count()); i++) {
      await tabs.nth(i).click()
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow, `herramienta ${i + 1}`).toBeLessThanOrEqual(0)
    }
    await signUp(page).scrollIntoViewIfNeeded()
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBeLessThanOrEqual(0)
  })
}
