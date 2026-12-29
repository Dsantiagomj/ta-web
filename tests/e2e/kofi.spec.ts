import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { MODES, THEMES } from '../../src/lib/theme/theme.ts'
import { computedContrast } from './colors.ts'
import { farFromFooter } from './fixtures/kofi.ts'
import { frame } from './frame.ts'
import { seedChecklists } from './seed/checklists.ts'
import { seedGuide } from './seed/guides.ts'

// El Ko-fi de Torre (DESIGN.md, Layout: Ko-fi): ya no va en la cabecera; queda uno flotante
// abajo a la derecha de todo el sitio, que se va al llegar al pie, donde está el grande. Los dos
// abren su Ko-fi en otra pestaña.

const KOFI = 'https://ko-fi.com/torrentearcano'
const FAB_NAME = 'Apoya en Ko-fi (se abre en otra pestaña)'
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
const url = `/${seedGuide.slug}`

async function open(page: Page, path = url) {
  await page.goto(path)
  await expect(page.locator('[data-site-header][data-ready]')).toHaveCount(1)
}

test.describe('la cabecera sin Ko-fi', () => {
  for (const width of [390, 768, 1024, 1200, 1280, 1440, 1584, 1728]) {
    test(`a ${width}px no hay botón de Ko-fi en la barra y nada desborda`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      await open(page)
      await expect(page.locator('.site-hdr .hkofi')).toHaveCount(0)
      await expect(page.getByRole('banner').getByRole('link', { name: /Ko-fi/ })).toHaveCount(0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
    })
  }

  test('el menú del móvil sigue enlazando el Ko-fi entre las redes', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await open(page)
    await page.getByRole('button', { name: 'Menú' }).click()
    const link = page.locator('#site-sheet').getByRole('link', { name: /Ko-fi/ })
    await expect(link).toHaveAttribute('href', KOFI)
    await expect(link).toHaveAttribute('target', '_blank')
  })
})

test.describe('el Ko-fi flotante', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  /** Baja hasta dejar el borde de arriba del pie a `offset` px del borde de abajo de la pantalla. */
  async function footerAt(page: Page, offset: number) {
    await page.evaluate((offset) => {
      const top = document.querySelector('.site-ft')!.getBoundingClientRect().top + scrollY
      scrollTo({ top: top - innerHeight + offset, behavior: 'instant' })
    }, offset)
  }

  test('a media página se ve abajo a la derecha y abre Ko-fi en otra pestaña', async ({ page }) => {
    await open(page)
    await footerAt(page, -600)
    const fab = page.locator('.kofi-dock').getByRole('link', { name: FAB_NAME })
    await expect(fab).toBeVisible()
    await expect(fab).toHaveAttribute('href', KOFI)
    await expect(fab).toHaveAttribute('target', '_blank')
    await expect(fab).toHaveAttribute('rel', 'noopener')
    await expect(fab.locator('.kofi-fab__t')).toBeVisible()
    const box = (await fab.boundingBox())!
    expect(box.x + box.width).toBeLessThanOrEqual(frame(1440).right + 0.5)
    expect(box.x + box.width).toBeGreaterThan(frame(1440).right - 2)
    expect(900 - (box.y + box.height)).toBeGreaterThanOrEqual(16)
    expect(900 - (box.y + box.height)).toBeLessThanOrEqual(32)
  })

  test('va antes del pie y por debajo de la cabecera', async ({ page }) => {
    await open(page)
    const order = await page.evaluate(() => {
      const dock = document.querySelector('.kofi-dock')!
      const footer = document.querySelector('.site-ft')!
      return dock.compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING
    })
    expect(order).toBeTruthy()
    const z = (selector: string) =>
      page.locator(selector).evaluate((node) => Number(getComputedStyle(node).zIndex))
    expect(await z('.kofi-dock')).toBeLessThan(await z('.site-hdr'))
  })

  test('al llegar al pie se va, y nunca lo pisa', async ({ page }) => {
    await open(page)
    const fab = page.locator('.kofi-fab')
    await footerAt(page, -600)
    await expect(fab).toBeVisible()
    // Con el pie asomando, el botón queda por encima de su borde.
    await footerAt(page, 24)
    const [fabBox, footerBox] = [
      (await fab.boundingBox())!,
      (await page.locator('.site-ft').boundingBox())!,
    ]
    expect(fabBox.y + fabBox.height).toBeLessThanOrEqual(footerBox.y + 0.5)
    // Con el pie en pantalla, ya no está.
    await footerAt(page, 400)
    await expect(fab).toBeHidden()
    await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }))
    await expect(fab).toBeHidden()
    // Y vuelve al subir.
    await footerAt(page, -600)
    await expect(fab).toBeVisible()
  })

  // El corte en diagonal del pie sube sobre la portada (home/base.css).
  test('en la portada también se queda encima del pie', async ({ page }) => {
    await open(page, '/')
    await footerAt(page, 24)
    const fab = (await page.locator('.kofi-fab').boundingBox())!
    const footer = (await page.locator('.site-ft').boundingBox())!
    expect(fab.y + fab.height).toBeLessThanOrEqual(footer.y + 0.5)
  })

  test('en el móvil es solo la taza, con el mismo nombre', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await open(page)
    await footerAt(page, -500)
    const fab = page.locator('.kofi-dock').getByRole('link', { name: FAB_NAME })
    await expect(fab).toBeVisible()
    const box = (await fab.boundingBox())!
    expect(box.width).toBeLessThanOrEqual(52)
    expect(box.height).toBeGreaterThanOrEqual(44)
    expect(390 - (box.x + box.width)).toBeGreaterThanOrEqual(16)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
  })

  test('el menú del móvil abierto lo tapa', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await open(page)
    await footerAt(page, -500)
    const box = (await page.locator('.kofi-fab').boundingBox())!
    await page.getByRole('button', { name: 'Menú' }).click()
    await expect(page.locator('#site-sheet')).toBeVisible()
    const hit = await page.evaluate(
      ([x, y]) => document.elementFromPoint(x, y)?.closest('.kofi-fab') !== null,
      [box.x + box.width / 2, box.y + box.height / 2],
    )
    expect(hit).toBe(false)
  })

  test('en la portada, en el móvil, espera a que pase la búsqueda: nunca tapa «Buscar»', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    const fab = page.locator('.kofi-fab')
    const go = page.locator('.ask__go')
    // Una pantalla en la que «Buscar» cae justo donde flota el botón, sea cual sea el alto de
    // la portada de prueba.
    const box = (await go.boundingBox())!
    await page.setViewportSize({ width: 390, height: Math.round(box.y + box.height + 24) })
    await expect(go).toBeInViewport({ ratio: 1 })
    await expect(fab).toBeHidden()
    // Con la búsqueda más arriba, sale; también al llegar de un salto.
    await page.evaluate(() => scrollTo({ top: 200, behavior: 'instant' }))
    await expect(fab).toBeVisible()
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
    await expect(fab).toBeHidden()
    await page.evaluate(() => scrollTo({ top: 1200, behavior: 'instant' }))
    await expect(fab).toBeVisible()
  })

  test('con la búsqueda de la portada abierta, se aparta', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    await page.evaluate(() => scrollTo({ top: 200, behavior: 'instant' }))
    await expect(page.locator('.kofi-fab')).toBeVisible()
    await page.getByRole('combobox').fill('seis')
    await expect(page.locator('.ask .cbx')).toBeVisible()
    await expect(page.locator('.kofi-fab')).toBeHidden()
  })

  test('lejos del pie, en una guía, sale', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 640 })
    await open(page)
    await farFromFooter(page)
    await expect(page.locator('.kofi-fab')).toBeVisible()
  })

  test('en una checklist no sale a ningún ancho: tapaba las casillas de la derecha (UX-10)', async ({
    page,
  }) => {
    for (const viewport of [
      { width: 1280, height: 800 },
      { width: 390, height: 640 },
    ]) {
      await page.setViewportSize(viewport)
      await page.goto(`/${seedChecklists.nebuloso.slug}`)
      await expect(page.locator('.ck-diary')).toBeVisible()
      await farFromFooter(page)
      await expect(page.locator('.kofi-fab')).toBeHidden()
      // Ahí solo queda el del pie.
      await expect(
        page.locator('.site-ft').getByRole('link', { name: /Ko-fi/ }).first(),
      ).toBeAttached()
    }
  })

  test('no se imprime', async ({ page }) => {
    await open(page)
    await footerAt(page, -600)
    await page.emulateMedia({ media: 'print' })
    await expect(page.locator('.kofi-fab')).toBeHidden()
  })

  for (const mode of MODES) {
    test(`la cabecera y el flotante pasan axe en Amakna ${mode}`, async ({
      page,
      context,
      baseURL,
    }) => {
      await context.addCookies([{ name: 'ta-mode', value: mode, url: baseURL! }])
      await open(page)
      await footerAt(page, -600)
      await expect(page.locator('.kofi-fab')).toBeVisible()
      const results = await new AxeBuilder({ page })
        .include('.site-hdr')
        .include('.kofi-dock')
        .withTags(WCAG)
        .analyze()
      expect(results.violations.map(({ id, nodes }) => ({ id, n: nodes.length }))).toEqual([])
    })
  }

  for (const theme of THEMES) {
    for (const mode of MODES) {
      test(`en ${theme} ${mode}, su texto se lee (4,5:1) y su borde se ve sobre la página (3:1)`, async ({
        page,
        context,
        baseURL,
      }) => {
        await context.addCookies([
          { name: 'ta-theme', value: theme, url: baseURL! },
          // Los de Premium se pintan con la pista (applyPremium, picker-ui.ts).
          { name: 'ta-premium', value: '1', url: baseURL! },
          { name: 'ta-mode', value: mode, url: baseURL! },
        ])
        await open(page)
        const colors = await page.locator('.kofi-fab').evaluate((node) => {
          const style = getComputedStyle(node)
          return {
            fill: style.backgroundColor,
            ink: style.color,
            line: style.borderTopColor,
            bg: getComputedStyle(document.documentElement).backgroundColor,
          }
        })
        expect(computedContrast(colors.ink, colors.fill)).toBeGreaterThanOrEqual(4.5)
        expect(computedContrast(colors.line, colors.bg)).toBeGreaterThanOrEqual(3)
      })
    }
  }

  test('con movimiento reducido entra sin animación', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      reducedMotion: 'reduce',
    })
    const page = await context.newPage()
    await page.goto(url)
    const timed = await page
      .locator('.kofi-fab')
      .evaluate(
        (node) =>
          node
            .getAnimations()
            .filter((a) => a.timeline === document.timeline && a.playState !== 'finished').length,
      )
    expect(timed).toBe(0)
    await context.close()
  })

  test('en colores forzados conserva su borde', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' })
    await open(page)
    await footerAt(page, -600)
    const border = await page.locator('.kofi-fab').evaluate((node) => {
      const style = getComputedStyle(node)
      return { width: parseFloat(style.borderTopWidth), style: style.borderTopStyle }
    })
    expect(border.width).toBeGreaterThanOrEqual(1)
    expect(border.style).toBe('solid')
  })
})
