import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { seedChecklists } from './seed/checklists.ts'

// Los ajustes de las checklists (DESIGN.md, Checklist settings), sobre el Nebuloso sembrado, que
// tiene tres pasos.

const url = `/${seedChecklists.nebuloso.slug}`
const KEY = 'ta-web:checklist-settings'

const panel = (page: Page) => page.getByRole('dialog', { name: 'Ajustes de la checklist' })
const openPanel = async (page: Page) => {
  await page.getByRole('button', { name: 'Ajustes de la checklist' }).click()
  await expect(panel(page)).toBeVisible()
}
const choose = (page: Page, setting: string, option: string) =>
  panel(page)
    .getByRole('group', { name: setting })
    .getByRole('radio', { name: option, exact: true })
    .check()
const stepBox = (page: Page, n: number) => page.getByRole('checkbox', { name: `Paso ${n} hecho` })
const row = (page: Page, n: number) => page.locator(`.ck-row[data-n="${n}"]`)
const open = (page: Page, n: number) => page.locator(`article#paso-${n}`)
const stored = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), KEY)
const settled = (page: Page) =>
  page.waitForFunction(() =>
    document
      .getAnimations()
      .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
      .every((a) => a.playState !== 'running'),
  )
const violations = async (page: Page) => {
  await settled(page)
  const { violations: found } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  return found.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) }))
}
/** Cuánto se sale la página de la ventana, a lo ancho. */
const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test('al volver abre tu siguiente paso, y con «El paso 1», el primero', async ({ page }) => {
  await page.goto(url)
  await stepBox(page, 1).check()
  await page.goto(url)
  await expect(open(page, 2)).toBeVisible()
  await expect(row(page, 2)).toHaveAttribute('aria-current', 'true')
  expect(new URL(page.url()).hash).toBe('')

  await openPanel(page)
  await choose(page, 'Al abrirla, ir a', 'El paso 1')
  await page.goto(url)
  await expect(open(page, 1)).toBeVisible()
  // Una dirección con su paso manda siempre. Desde otra página: solo con el `#`, no recarga.
  await page.goto('about:blank')
  await page.goto(`${url}#paso-3`)
  await expect(open(page, 3)).toBeVisible()
})

test('con «Quedarme», completar un paso no cambia de paso', async ({ page }) => {
  await page.goto(url)
  await openPanel(page)
  await choose(page, 'Al completar un paso', 'Quedarme')
  await panel(page).getByRole('button', { name: 'Cerrar los ajustes' }).click()
  await page.getByRole('button', { name: 'Completar paso 1' }).click()
  await expect(stepBox(page, 1)).toBeChecked()
  await settled(page)
  await expect(open(page, 1)).toBeVisible()
})

test('los pasos hechos siguen ocultos al volver, también con el filtro', async ({ page }) => {
  await page.goto(url)
  await stepBox(page, 1).check()
  await page.getByRole('button', { name: /^Pendientes/ }).click()
  expect(await stored(page)).toMatchObject({ done: 'hide' })
  await page.goto(url)
  await expect(row(page, 1)).toBeHidden()
  await expect(row(page, 2)).toBeVisible()
  await openPanel(page)
  await choose(page, 'Pasos hechos', 'Mostrar')
  await expect(row(page, 1)).toBeVisible()
})

test('la lista compacta y el tamaño se ven al momento y desde el primer pintado', async ({
  page,
}) => {
  await page.goto(url)
  const height = () => row(page, 2).evaluate((el) => el.getBoundingClientRect().height)
  const full = await height()
  await openPanel(page)
  await choose(page, 'Cada paso', 'Compacto')
  expect(await height()).toBeLessThan(full)
  await choose(page, 'Tamaño de letra', 'Grande')
  await page.reload({ waitUntil: 'commit' })
  await page.locator('main.ck').waitFor({ state: 'attached' })
  const html = page.locator('html')
  await expect(html).toHaveAttribute('data-ck-list', 'compact')
  await expect(html).toHaveAttribute('data-ck-size', '3')

  await openPanel(page)
  await panel(page).getByRole('button', { name: 'Restablecer' }).click()
  await expect(html).not.toHaveAttribute('data-ck-list')
  expect(await height()).toBe(full)
})

test('Escape lo cierra y devuelve el foco; la página sigue viva detrás', async ({ page }) => {
  await page.goto(url)
  await openPanel(page)
  await row(page, 2).locator('.ck-row__b').click()
  await expect(open(page, 2)).toBeVisible()
  await expect(panel(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(panel(page)).toBeHidden()
  await expect(page.getByRole('button', { name: 'Ajustes de la checklist' })).toBeFocused()
})

for (const width of [1440, 1024, 768, 390]) {
  for (const mode of ['dark', 'light'] as const) {
    test(`el panel pasa axe y nada se sale a ${width}px en ${mode}`, async ({
      page,
      context,
      baseURL,
    }) => {
      await context.addCookies([{ name: 'ta-mode', value: mode, url: baseURL! }])
      await page.setViewportSize({ width, height: 844 })
      await page.goto(url)
      await openPanel(page)
      expect(await violations(page)).toEqual([])
      for (const size of ['Pequeña', 'Grande']) {
        await choose(page, 'Tamaño de letra', size)
        expect(await overflow(page), size).toBeLessThanOrEqual(0)
      }
      const cut = await panel(page).evaluate((el) =>
        [...el.querySelectorAll<HTMLElement>('label, .ckset__name, .ckset__foot > *')]
          .filter((one) => one.scrollWidth > one.clientWidth + 1)
          .map((one) => one.textContent),
      )
      expect(cut).toEqual([])
    })
  }
}

test('en el móvil es una hoja: un toque fuera la cierra', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(url)
  await openPanel(page)
  await settled(page)
  await page.mouse.click(195, 40)
  await expect(panel(page)).toBeHidden()
})
