import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import news from '../../src/lib/news/news.json' with { type: 'json' }
import { newsStrings } from '../../src/components/news/strings.ts'

// /novedades (DESIGN.md, News page): lo que cambió en la web para quien la lee. Sale de
// src/lib/news/news.json, no de la base.

const PATH = '/novedades'
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
const setMode = (page: Page, baseURL: string | undefined, mode: string) =>
  page.context().addCookies([{ name: 'ta-mode', value: mode, url: baseURL }])

test('se llega desde el pie, cuenta lo publicado y no la propuesta del próximo release', async ({
  page,
}) => {
  await page.goto('/')
  await page.locator('footer').getByRole('link', { name: 'Novedades', exact: true }).click()
  await expect(page).toHaveURL(PATH)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(newsStrings.title)
  // El último día va en grande; los demás, en el camino. Todos con su ancla.
  await expect(page.locator('.nv-now')).toHaveId(news.days[0].date)
  const before = await page.locator('.nv-day').evaluateAll((days) => days.map((day) => day.id))
  expect(before).toEqual(news.days.slice(1).map((day) => day.date))
  const main = page.locator('main')
  await expect(main).toContainText(news.days.flatMap((day) => day.items)[0].title)
  const next = news.next as { items?: { title: string }[] } | null
  for (const { title } of next?.items ?? []) await expect(main).not.toContainText(title)
})

test('lleva sus metadatos; una dirección más larga es 404', async ({ page, baseURL }) => {
  const { title, description } = newsStrings.seo
  await page.goto(PATH)
  await expect(page).toHaveTitle(title)
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', description)
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${baseURL}${PATH}`)
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0)
  expect((await page.goto(`${PATH}/otra-cosa`))?.status()).toBe(404)
})

for (const mode of ['dark', 'light'] as const) {
  test(`en ${mode}: solo las capturas de ese modo, nítidas, y axe sin fallos`, async ({
    page,
    baseURL,
  }) => {
    await setMode(page, baseURL, mode)
    const other = mode === 'dark' ? 'light' : 'dark'
    const wrong: string[] = []
    page.on('request', (request) => {
      if (request.url().includes(`-${other}.webp`)) wrong.push(request.url())
    })
    await page.goto(PATH)
    const shots = page.locator(`.nv-only-${mode}`)
    for (const shot of await shots.all()) {
      await shot.scrollIntoViewIfNeeded()
      await expect
        .poll(() => shot.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth))
        .toBeGreaterThan(0)
      // Nunca más ancha que su archivo.
      expect(
        await shot.evaluate((img: HTMLImageElement) => img.clientWidth <= img.naturalWidth),
      ).toBe(true)
    }
    await expect(page.locator(`.nv-only-${other}`).first()).toBeHidden()
    expect(wrong.filter((url) => url.includes('/img/novedades/'))).toEqual([])
    const { violations } = await new AxeBuilder({ page }).include('main').withTags(WCAG).analyze()
    expect(violations.map(({ id, nodes }) => ({ id, n: nodes.length }))).toEqual([])
  })
}

test('cabe en el móvil, sin desplazamiento horizontal', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await page.goto(PATH)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
})

test('las fechas y los enlaces miden lo que pide un dedo', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, hasTouch: true, isMobile: true })
  const page = await context.newPage()
  await page.goto(PATH)
  const heights = await page
    .locator('.nv-date a, .nv-now__go, .nv-card, .nv-item')
    .evaluateAll((links) => links.map((link) => link.getBoundingClientRect().height))
  expect(heights.length).toBeGreaterThan(0)
  expect(Math.min(...heights)).toBeGreaterThanOrEqual(44)
  await context.close()
})
