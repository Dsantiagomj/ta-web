import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { seedChecklists } from './seed/checklists.ts'

// Los ajustes de las checklists (DESIGN.md, Checklist settings), sobre el Nebuloso sembrado, que
// tiene tres pasos.

const url = `/${seedChecklists.nebuloso.slug}`
const rushUrl = `/${seedChecklists.rush.slug}`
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

test('al volver en tu siguiente paso, la lista y los filtros siguen respondiendo', async ({
  page,
}) => {
  await page.goto(url)
  await stepBox(page, 1).check()
  await page.goto(url)
  await expect(open(page, 2)).toBeVisible()
  await row(page, 3).click()
  await expect(open(page, 3)).toBeVisible()
  await expect(row(page, 3)).toHaveAttribute('aria-current', 'true')
  await page.getByRole('button', { name: /^Hechos/ }).click()
  await expect(page.getByRole('button', { name: /^Hechos/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(row(page, 2)).toBeHidden()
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

test('los pasos hechos siguen ocultos al recargar con un paso en la dirección', async ({
  page,
}) => {
  await page.goto(url)
  await stepBox(page, 1).check()
  await page.getByRole('button', { name: /^Pendientes/ }).click()
  await row(page, 3).locator('.ck-row__b').click()
  await expect(page).toHaveURL(/#paso-3$/)
  await page.reload()
  await expect(open(page, 3)).toBeVisible()
  await expect(row(page, 1)).toBeHidden()
  await expect(row(page, 2)).toBeVisible()
  await expect(row(page, 3)).toBeInViewport()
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

test('los objetos que ya tienes se van tras su ✓ y el aviso los devuelve', async ({ page }) => {
  await page.goto(`${url}#paso-1`)
  await openPanel(page)
  await choose(page, 'Objetos que ya tienes', 'Ocultar')
  await page.keyboard.press('Escape')
  const step = open(page, 1)
  const rows = step.locator('.ck-need:visible')
  const total = await rows.count()
  await rows.first().getByRole('checkbox').check()
  await expect(rows).toHaveCount(total - 1)
  await expect(step.getByText('Ya tienes 1 objeto más de este paso.')).toBeVisible()
  // Al volver ya no está, sin verse un momento.
  await page.reload()
  await expect(step.getByText('Ya tienes 1 objeto más de este paso.')).toBeVisible()
  await expect(rows).toHaveCount(total - 1)
  await step.getByRole('button', { name: 'Mostrar' }).click()
  await expect(rows).toHaveCount(total)
  expect(await violations(page)).toEqual([])
})

test('una misión hecha se pliega, y «Ver objetivos» no la desmarca', async ({ page }) => {
  await page.goto(`${url}#paso-1`)
  await openPanel(page)
  await choose(page, 'Al completar un paso', 'Quedarme')
  await choose(page, 'Misiones hechas', 'Plegadas')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Completar paso 1' }).click()
  await row(page, 2).locator('.ck-row__b').click()
  const step = open(page, 2)
  const quest = step.locator('.ck-q')
  const height = () => quest.evaluate((el) => el.getBoundingClientRect().height)
  await expect(quest).toBeVisible()
  const full = await height()
  await page.getByRole('button', { name: 'Completar paso 2' }).click()
  await expect(quest).toHaveAttribute('data-fold')
  await settled(page)
  expect(await height()).toBeLessThan(full)
  expect(await violations(page)).toEqual([])
  await quest.getByRole('button', { name: /^Ver objetivos de/ }).click()
  await expect(quest.locator('.ck-route')).toBeVisible()
  await expect(quest).toHaveAttribute('data-state', 'done')
})

test('sin las almas del Ocre, su jefe sale en «Jefes»', async ({ page }) => {
  await page.goto(`${rushUrl}#paso-1`)
  const souls = open(page, 1).getByRole('region', { name: 'Almas para el Dofus Ocre' })
  const boss = await souls.locator('.ck-need__t > span').first().textContent()
  const bosses = open(page, 1).getByRole('region', { name: 'Jefes' })
  await expect(bosses.getByText(boss!)).toHaveCount(0)
  await openPanel(page)
  await choose(page, 'Almas para el Dofus Ocre', 'Ocultar')
  await expect(souls).toBeHidden()
  await expect(bosses.getByText(boss!)).toBeVisible()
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

test('en el móvil, si el navegador cierra la hoja sin Escape, un toque la vuelve a abrir', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(url)
  await openPanel(page)
  // Así la cierra el gesto o el botón «atrás» de Android: sin keydown de Escape.
  await page.evaluate(() => document.querySelector<HTMLDialogElement>('dialog.ckset')?.close())
  await expect(panel(page)).toBeHidden()
  const button = page.getByRole('button', { name: 'Ajustes de la checklist' })
  await expect(button).toHaveAttribute('aria-expanded', 'false')
  await openPanel(page)
})

test('con un diálogo de la página encima, Escape cierra ese diálogo y no el panel', async ({
  page,
}) => {
  await page.goto(url)
  await openPanel(page)
  // El panel tapa «⋯» a la derecha: se llega con el teclado, como haría quien no usa ratón.
  await page.getByRole('button', { name: 'Más opciones' }).press('Enter')
  await page.getByRole('button', { name: 'Copia de seguridad' }).press('Enter')
  const backup = page.getByRole('dialog', { name: 'Copia de seguridad' })
  await expect(backup).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(backup).toBeHidden()
  await expect(panel(page)).toBeVisible()
})
