import { expect, test, type Page } from '@playwright/test'

import { seedChecklists } from './seed/checklists.ts'

// Los tramos de la lista de pasos («Nivel 1 a 20 · Incarnam»), sobre el rush que siembra
// scripts/seed-e2e.ts: el paso 1 abre el primero y el 2 el segundo, con su entrada; el 3 va en
// el del 2. La numeración, el recuento y el progreso siguen siendo de toda la checklist.

const rush = seedChecklists.rush
const [first, second] = rush.sections as { title: string; intro?: string }[]

const list = (page: Page) => page.locator('.ck-list')
const heading = (page: Page, name: string) =>
  list(page).getByRole('heading', { level: 3, name, exact: true })
const rows = (page: Page) => page.locator('.ck-row:not([hidden])')

test.describe('los tramos de la lista de pasos', () => {
  test('cada tramo con su título y sus pasos, numerados en toda la checklist', async ({ page }) => {
    await page.goto(`/${rush.slug}`)
    await expect(heading(page, first.title)).toBeVisible()
    await expect(heading(page, second.title)).toBeVisible()
    await expect(list(page).getByText(second.intro!)).toBeVisible()
    await expect(page.getByRole('list', { name: first.title }).getByRole('listitem')).toHaveCount(1)
    const later = page.getByRole('list', { name: second.title }).locator('.ck-row')
    await expect(later).toHaveCount(2)
    await expect(later.first()).toHaveAttribute('data-n', '2')
    await expect(later.last()).toHaveAttribute('data-n', '3')
    // El recuento es el de toda la checklist, como sin tramos.
    await expect(page.locator('.ck-prog__s')).toHaveText('0/3 pasos')
  })

  test('el filtro y el buscador esconden el tramo que se queda sin pasos', async ({ page }) => {
    await page.goto(`/${rush.slug}`)
    await page.getByRole('checkbox', { name: 'Paso 1 hecho' }).check()
    await expect(page.locator('.ck-prog__s')).toHaveText('1/3 pasos')

    await page.getByRole('button', { name: /^Pendientes/ }).click()
    // El paso abierto se va de la lista al abrir otro.
    await page.locator('.ck-row[data-n="2"] .ck-row__b').click()
    await expect(rows(page)).toHaveCount(2)
    await expect(heading(page, first.title)).toBeHidden()
    await expect(heading(page, second.title)).toBeVisible()

    await page.getByRole('button', { name: /^Hechos/ }).click()
    await expect(rows(page)).toHaveCount(1)
    await expect(heading(page, first.title)).toBeVisible()
    await expect(heading(page, second.title)).toBeHidden()

    await page.getByRole('button', { name: /^Todos/ }).click()
    // El título de un tramo encuentra todos sus pasos.
    await page.getByRole('searchbox', { name: 'Buscar un paso por número o texto' }).fill('astrub')
    await expect(rows(page)).toHaveCount(2)
    await expect(heading(page, first.title)).toBeHidden()
    await expect(heading(page, second.title)).toBeVisible()
  })

  test('en la hoja del móvil, el título del paso no pasa por debajo de la ×', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(`/${rush.slug}`)
    await page.locator('.ck-rows [data-pick="1"]').click()
    const sheet = page.locator('[data-ck-sheet]')
    await expect(sheet.locator('article#paso-1')).toBeVisible()
    // Lo que ocupa el texto, no la caja del título, que va hasta el borde.
    const lines = await sheet.locator('article#paso-1 .ck-dh__t').evaluate((title) => {
      const range = document.createRange()
      range.selectNodeContents(title)
      return [...range.getClientRects()].map(({ left, right, top, bottom }) => ({
        left,
        right,
        top,
        bottom,
      }))
    })
    const close = (await sheet.locator('.ck-x').boundingBox())!
    const under = lines.filter(
      (line) =>
        line.right > close.x &&
        line.left < close.x + close.width &&
        line.bottom > close.y &&
        line.top < close.y + close.height,
    )
    expect(under).toEqual([])
  })

  test('una checklist sin tramos sigue con su lista de siempre', async ({ page }) => {
    await page.goto(`/${seedChecklists.nebuloso.slug}`)
    await expect(page.getByRole('list', { name: 'Pasos' }).getByRole('listitem')).toHaveCount(3)
    await expect(page.locator('.ck-tramo')).toHaveCount(0)
  })
})
