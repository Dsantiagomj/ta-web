import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { docId, logInPanel, openTab, releaseLocks, WCAG } from './panel-helpers.ts'
import { E2E_PANEL_USER_7, seedGuide } from './seed/guides.ts'

// El selector de objetos de DofusDB del panel: bajo un campo de objeto, «Buscar en DofusDB»
// busca cualquier objeto del juego por su nombre y, al elegirlo, el campo apunta a él. DofusDB
// y el servidor se sustituyen en el navegador (las pruebas no salen a la red); lo que se
// comprueba es lo que ve y hace Torre. El servidor, con su base, está en
// tests/integration/dofusdb-items-picker.test.ts. No guarda ningún documento.

let userId: number

test.beforeEach(async ({ page }) => {
  userId = await logInPanel(page, E2E_PANEL_USER_7)
})

test.afterEach(async ({ page }) => {
  await releaseLocks(page, userId)
})

// Un PNG de 1×1 px: el icono que el servidor daría, sin pedir nada a DofusDB.
const ICON =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='

const FOUND = [
  {
    dofusId: 7298,
    name: 'Piel de rojiva',
    level: 140,
    type: 'Piel',
    iconId: 1,
    id: null,
    iconUrl: ICON,
  },
  {
    dofusId: 7299,
    name: 'Piel de rojiva roja',
    level: 12,
    type: null,
    iconId: 2,
    id: 5,
    iconUrl: ICON,
  },
]

/** Abre una guía sembrada en «Resumen» con una fila nueva de Necesitarás y su selector. */
async function openPicker(page: Page) {
  const id = await docId(page, 'quest-guides', seedGuide.slug)
  await page.goto(`/admin/collections/quest-guides/${id}`)
  await openTab(page.locator('.tabs-field__tab-button', { hasText: 'Resumen' }))
  await page.getByRole('button', { name: 'Añadir Objeto' }).first().click()
  await page.getByRole('button', { name: 'Buscar en DofusDB' }).first().click()
  return page.getByRole('dialog', { name: 'Buscar un objeto de DofusDB' })
}

test('busca por nombre, elige con el teclado y el campo apunta al objeto guardado', async ({
  page,
}) => {
  const items = await (await page.request.get('/api/items?limit=1&depth=0')).json()
  const stored = items.docs[0] as { id: number; name: string }
  const searches: string[] = []
  const imports: unknown[] = []
  await page.route('**/api/dofusdb-items/search*', (route) => {
    searches.push(new URL(route.request().url()).searchParams.get('q') ?? '')
    return route.fulfill({ json: { items: FOUND } })
  })
  await page.route('**/api/dofusdb-items/import', (route) => {
    imports.push(route.request().postDataJSON())
    return route.fulfill({ json: { id: stored.id, dofusId: 7299, name: stored.name } })
  })

  // El reloj de la página, instalado antes de cargarla, para no esperar el plazo de la búsqueda.
  await page.clock.install()
  const dialog = await openPicker(page)
  const search = dialog.getByRole('combobox', { name: 'Nombre del objeto' })
  await expect(search).toBeFocused()

  // Con menos letras de las necesarias no pregunta a nadie y lo dice. El selector espera a que
  // Torre deje de escribir antes de buscar: pasado ese plazo, sigue sin preguntar.
  await search.fill('pi')
  await page.clock.runFor(1000)
  await expect(dialog.getByText('Escribe al menos 3 letras.')).toBeVisible()
  expect(searches).toEqual([])

  await search.fill('piel de rojiva')
  await page.clock.runFor(1000)
  await expect(dialog.getByRole('option')).toHaveCount(2)
  expect(searches).toEqual(['piel de rojiva'])
  const first = dialog.getByRole('option').first()
  await expect(first).toContainText('Piel de rojiva')
  await expect(first).toContainText('Nivel 140 · Piel')
  await expect(dialog.locator('img.ta-picker__thumb')).toHaveCount(2)
  await expect(dialog.getByRole('option').nth(1)).toContainText('Ya está')

  // El diálogo y sus filas entran con una transición de opacidad: el contraste se mide en reposo.
  await expect
    .poll(() =>
      dialog.evaluate((el) => {
        const moving = el.getAnimations({ subtree: true })
        return moving.filter((animation) => animation.playState === 'running').length
      }),
    )
    .toBe(0)
  const axe = await new AxeBuilder({ page }).include('dialog[open]').withTags(WCAG).analyze()
  expect(axe.violations).toEqual([])

  // Flecha abajo y Enter: elige el segundo; el servidor recibe su ID de DofusDB.
  await search.press('ArrowDown')
  await expect(dialog.getByRole('option').nth(1)).toHaveAttribute('aria-selected', 'true')
  await search.press('Enter')
  await expect(dialog).toBeHidden()
  expect(imports).toEqual([{ dofusId: 7299 }])

  // El campo apunta al objeto que devolvió el servidor, sin guardar la guía.
  await expect(page.getByText(`Objeto 1: ${stored.name}`)).toBeVisible()
})

test('si no se puede guardar el objeto, lo dice y el selector sigue abierto', async ({ page }) => {
  await page.route('**/api/dofusdb-items/search*', (route) =>
    route.fulfill({ json: { items: FOUND } }),
  )
  await page.route('**/api/dofusdb-items/import', (route) =>
    route.fulfill({
      status: 502,
      json: { error: 'No se pudo guardar el objeto. Prueba otra vez.' },
    }),
  )
  const dialog = await openPicker(page)
  await dialog.getByRole('combobox', { name: 'Nombre del objeto' }).fill('piel')
  await dialog.getByRole('option').first().click()
  await expect(dialog.getByRole('alert')).toHaveText('No se pudo traer el objeto. Prueba otra vez.')
  await expect(dialog).toBeVisible()
})

test('si DofusDB no responde, el selector lo dice sin romperse; Esc lo cierra', async ({
  page,
}) => {
  await page.route('**/api/dofusdb-items/search*', (route) =>
    route.fulfill({
      status: 502,
      json: { error: 'DofusDB no responde. Prueba otra vez en un momento.' },
    }),
  )
  const dialog = await openPicker(page)
  await dialog.getByRole('combobox', { name: 'Nombre del objeto' }).fill('piel')
  await expect(dialog.getByRole('alert')).toHaveText('No se pudo buscar. Prueba otra vez.')
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
})

test('con la página de DofusDB llena pide afinar; cerrar corta un guardado que no acaba', async ({
  page,
}) => {
  await page.route('**/api/dofusdb-items/search*', (route) =>
    route.fulfill({ json: { items: FOUND, more: true } }),
  )
  // Un DofusDB colgado: el guardado nunca responde.
  await page.route('**/api/dofusdb-items/import', () => {})
  const dialog = await openPicker(page)
  await dialog.getByRole('combobox', { name: 'Nombre del objeto' }).fill('piel')
  await expect(
    dialog.getByText('Hay más objetos con ese nombre: escribe más para afinar.'),
  ).toBeVisible()
  await dialog.getByRole('option').first().click()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
})
