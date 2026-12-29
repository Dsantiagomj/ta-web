import { expect, test, type Page } from '@playwright/test'

import { seedGuide } from './seed/guides.ts'

// «La ruta de la misión» (DESIGN.md, Quest route), sobre la guía de prueba: empieza en [7,-19] y
// su segundo paso va a [3,-17]. Aquí no hay dominio de archivos, así que el mapa va sin dibujo.

const url = `/${seedGuide.slug}`
const panel = (page: Page) => page.getByRole('complementary', { name: 'La ruta de la misión' })
const whole = (page: Page) => panel(page).getByRole('img', { name: /Mundo de los Doce/ })

/** Lleva un paso a donde se lee: a un tercio de la ventana. */
const read = (page: Page, step: number) =>
  page.locator(`#paso-${step}`).evaluate((element) => {
    const top = element.getBoundingClientRect().top + window.scrollY
    window.scrollTo({ top: top - window.innerHeight * 0.3, behavior: 'instant' })
  })

/** El punto del mapa que mira la cámara. */
const camera = (page: Page) =>
  page.locator('.qroute__cam').evaluate((element) => {
    const style = getComputedStyle(element)
    return ['--route-x', '--route-y'].map((name) => Number(style.getPropertyValue(name)))
  })

/** La etiqueta de la casilla: «Ver toda la ruta» o «Seguir mi paso». */
const toggle = (page: Page) => panel(page).locator('label')

const scrolled = (page: Page) => page.evaluate(() => window.scrollY)

test.describe('la ruta de la misión', () => {
  test('en el escritorio va al lado de los pasos y la cámara sigue el que se lee', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(url)
    const steps = (await page.locator('.qsteps').boundingBox())!
    const map = (await panel(page).boundingBox())!
    expect(map.x).toBeGreaterThan(steps.x + steps.width)

    const start = panel(page).locator('.qroute__stop').first()
    const second = panel(page).locator('.qroute__stop').nth(1)
    await expect(start).toContainText('[7,-19]')
    await expect(start).toBeVisible()
    await expect(second).toBeHidden()
    const from = await camera(page)

    await read(page, 2)
    await expect(second).toBeVisible()
    await expect(second).toContainText('[3,-17]')
    await expect(start).toBeHidden()
    // Cuatro posiciones a la izquierda y dos abajo, en píxeles del mapa del juego.
    const to = await camera(page)
    expect(from[0]! - to[0]!).toBeCloseTo(4 * 69.5, 0)
    expect(to[1]! - from[1]!).toBeCloseTo(2 * 49.7, 0)
    // Y el panel sigue a la vista.
    await expect(panel(page).locator('.qroute__frame')).toBeInViewport({ ratio: 1 })
  })

  test('«Ver toda la ruta» la enseña entera sin mover la página, y «Seguir mi paso» vuelve', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(url)
    await read(page, 2)
    const before = await scrolled(page)
    await expect(whole(page)).toBeHidden()
    await toggle(page).click()
    await expect(whole(page)).toBeVisible()
    expect(await scrolled(page)).toBe(before)
    // Con el teclado es una casilla.
    await panel(page).getByRole('checkbox').press('Space')
    await expect(whole(page)).toBeHidden()
    expect(await scrolled(page)).toBe(before)
  })

  for (const width of [390, 768, 1024]) {
    test(`a ${width}px, la ruta entera va entre el primer paso y el segundo`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 })
      await page.goto(url)
      const [first, map, second] = await Promise.all(
        [page.locator('#paso-1'), panel(page), page.locator('#paso-2')].map(
          async (part) => (await part.boundingBox())!,
        ),
      )
      expect(map!.y).toBeGreaterThanOrEqual(first!.y + first!.height)
      expect(second!.y).toBeGreaterThanOrEqual(map!.y + map!.height)
      await expect(whole(page)).toBeVisible()
      await expect(panel(page).getByText('Ver toda la ruta')).toBeHidden()
    })
  }

  test('con movimiento reducido, la ruta entera y quieta', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(url)
    await expect(whole(page)).toBeVisible()
    await expect(panel(page).locator('.qroute__cam')).toBeHidden()
    await expect(panel(page).getByRole('checkbox')).toHaveCount(0)
  })

  test('sin JavaScript, la casilla y la cámara funcionan igual', async ({ browser, baseURL }) => {
    const context = await browser.newContext({
      javaScriptEnabled: false,
      baseURL,
      viewport: { width: 1440, height: 900 },
    })
    const page = await context.newPage()
    await page.goto(url)
    await read(page, 2)
    await toggle(page).click()
    await expect(whole(page)).toBeVisible()
    await context.close()
  })
})
