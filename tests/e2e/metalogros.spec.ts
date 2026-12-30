import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { MODES } from '../../src/lib/theme/theme.ts'
import { serveInHalves } from './fixtures/pagina-a-medias.ts'
import { seedAchievement as logro } from './seed/achievements.ts'

// El índice de metalogros (DESIGN.md, Metalogros index), sobre los metalogros que siembra
// scripts/seed-e2e.ts: Astrub, publicado, y Misiones de templo, sin nada publicado.

const url = '/metalogros'
const wm = (page: Page) => page.locator('.wm')
const row = (page: Page) => page.locator('.wm-row[data-zone="astrub"]')
const goals = (page: Page) => page.locator('.wm-zone[data-on] .wm-goal')
/** Que el mapa y la lista acaben de moverse. */
const settled = (page: Page) =>
  page.waitForFunction(() =>
    document
      .getAnimations()
      .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
      .every((a) => a.playState !== 'running'),
  )

test.describe('índice de metalogros', () => {
  test('una zona abre sus logros, la URL la sigue y se vuelve a todas', async ({ page }) => {
    await page.goto(url)
    await row(page).click()
    await expect(page).toHaveURL(/#astrub$/)
    await expect(page.getByRole('heading', { level: 2, name: logro.group.name })).toBeFocused()
    await expect(goals(page).getByRole('link', { name: new RegExp(logro.name) })).toBeVisible()
    await expect(row(page)).toBeHidden()

    await page.getByRole('button', { name: 'Todas las zonas' }).click()
    await expect(page).toHaveURL(/\/metalogros$/)
    await expect(row(page)).toBeVisible()
    await expect(row(page)).toBeFocused()

    // Atrás y adelante también; Escape vuelve a todas.
    await page.goBack()
    await expect(wm(page)).toHaveAttribute('data-open', 'astrub')
    await page.keyboard.press('Escape')
    await expect(wm(page)).not.toHaveAttribute('data-open')
  })

  test('el ancla abre su zona al llegar, con el título a la vista', async ({ page }) => {
    await page.goto(`${url}#astrub`)
    await expect(page.getByRole('heading', { level: 2, name: logro.group.name })).toBeInViewport()
    await expect(page.locator('.wm__figure img')).toBeVisible()
  })

  test('el personaje del mapa abre su zona, y su contorno también', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(url)
    await page.locator('.wm-pin[data-zone="astrub"] .wm-pin__f').click()
    await expect(wm(page)).toHaveAttribute('data-open', 'astrub')
    await page.keyboard.press('Escape')
    await expect(wm(page)).not.toHaveAttribute('data-open')
    await settled(page)
    await expect(page.locator('.wm-land[data-zone="astrub"]')).toBeAttached()
  })

  test('volver de un logro deja su fila a la vista, encendida un momento', async ({ page }) => {
    await page.goto(`${url}#astrub`)
    await goals(page)
      .getByRole('link', { name: new RegExp(logro.name) })
      .click()
    await expect(page).toHaveURL(new RegExp(`/${logro.slug}$`))
    await page
      .getByRole('navigation', { name: 'Ruta de navegación' })
      .getByRole('link', { name: logro.group.name })
      .click()
    await expect(wm(page)).toHaveAttribute('data-open', 'astrub')
    await expect(page.locator('.wm-goal[data-back]')).toContainText(logro.name)
    await expect(page.locator('.wm-goal[data-back]')).toBeInViewport()
  })

  test('un metalogro sin nada publicado se ve «En preparación», sin enlace', async ({ page }) => {
    await page.goto(url)
    const off = page.locator('.wm-row[aria-disabled="true"]')
    await expect(off).toContainText(logro.emptyGroup.name)
    await expect(off).toContainText('En preparación')
    await expect(page.getByRole('link', { name: new RegExp(logro.emptyGroup.name) })).toHaveCount(0)
  })

  test('el buscador encuentra logros y misiones; lo que está en preparación no se elige', async ({
    page,
  }) => {
    await page.goto(url)
    const input = page.getByRole('searchbox', { name: 'Busca una zona, un logro o una misión' })
    await input.fill('biblioteca')
    const off = page.locator('.wm-result', { hasText: logro.next.name })
    await expect(off).toHaveAttribute('aria-disabled', 'true')
    await input.fill('seis pies')
    await expect(page.getByRole('link', { name: /Seis pies bajo tierra/ })).toBeVisible()
    await input.press('Enter')
    await expect(page).toHaveURL(new RegExp(`/${logro.slug}$`))
  })

  test('el nivel deja las zonas con logros que empiezan ahí, y «Todos» las devuelve', async ({
    page,
  }) => {
    await page.goto(url)
    const level = page.getByRole('group', { name: 'Logros que empiezan en nivel' })
    const all = await page.locator('.wm-row').count()
    await level.getByRole('radio', { name: '200', exact: true }).check()
    await expect(level.getByRole('radio', { name: '200', exact: true })).toBeChecked()
    await expect(row(page)).toBeHidden()
    await level.getByRole('radio', { name: 'Todos' }).check()
    await expect(page.locator('.wm-row:visible')).toHaveCount(all)
  })

  test('en el móvil el mapa se queda arriba mientras se baja por la lista', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(`${url}#astrub`)
    const map = page.locator('.wm__map')
    await page.mouse.move(200, 700)
    await page.mouse.wheel(0, 150)
    const under = (await page.locator('.site-hdr').boundingBox())!.height
    await expect.poll(async () => Math.abs((await map.boundingBox())!.y - under)).toBeLessThan(2)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  })

  // En el móvil el título va encima del mapa y en el HTML, detrás.
  for (const cut of ['<header class="wm__head"', '<div class="wm__find"']) {
    test(`si la página llega a medias, el mapa no baja de golpe: ${cut}`, async ({
      page,
      baseURL,
    }) => {
      await page.setViewportSize({ width: 412, height: 823 })
      await page.addInitScript(() => {
        const seen = window as unknown as { shift: number }
        seen.shift = 0
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            seen.shift += (entry as PerformanceEntry & { value: number }).value
          }
        }).observe({ type: 'layout-shift', buffered: true })
      })
      const slow = await serveInHalves(baseURL!, url, cut)
      try {
        await page.goto(slow.url)
        await expect(page.locator('.wm__find')).toBeVisible()
        await page.waitForTimeout(300)
        expect(
          await page.evaluate(() => (window as unknown as { shift: number }).shift),
        ).toBeLessThan(0.02)
      } finally {
        slow.close()
      }
    })
  }

  test.describe('sin JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('la lista enlaza a los logros de cada zona, debajo', async ({ page }) => {
      await page.goto(url)
      await expect(row(page)).toHaveAttribute('href', '#astrub')
      await expect(
        page.locator('#astrub').getByRole('link', { name: new RegExp(logro.name) }),
      ).toBeVisible()
      // Lo que no haría nada no se ve.
      await expect(page.getByRole('searchbox')).toBeHidden()
      await expect(page.getByRole('button', { name: 'Todas las zonas' })).toBeHidden()
    })
  })

  for (const mode of MODES) {
    test(`pasa axe (WCAG 2.2 AA) en Arcano ${mode}, con y sin una zona abierta`, async ({
      page,
      context,
      baseURL,
    }) => {
      await context.addCookies([{ name: 'ta-mode', value: mode, url: baseURL! }])
      const violations = async () => {
        await settled(page)
        const { violations } = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze()
        return violations.map(({ id, nodes }) => ({ id, targets: nodes.map((n) => n.target) }))
      }
      await page.goto(url)
      await expect(page.locator('html')).toHaveAttribute('data-mode', mode)
      expect(await violations()).toEqual([])
      await row(page).click()
      await expect(goals(page).first()).toBeVisible()
      expect(await violations()).toEqual([])
    })
  }
})
