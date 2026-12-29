import { expect, test } from '@playwright/test'

import { navigationDefaults } from '../../src/lib/site-copy/defaults.ts'
import { logInPanel, releaseLocks } from './panel-helpers.ts'
import { E2E_PANEL_USER_2, seedGuide } from './seed/guides.ts'

// «Navegación», en «Ajustes»: Torre cambia la frase de una sección en el panel y el menú del
// móvil la enseña en la siguiente visita, sin esperar a la caché. Va con la frase de Dofus,
// que ninguna otra prueba mira, porque el resto de archivos corre a la vez, y deja el menú de
// siempre al acabar.

let userId: number

test.beforeEach(async ({ page }) => {
  userId = await logInPanel(page, E2E_PANEL_USER_2)
})

test.afterEach(async ({ page }) => {
  await releaseLocks(page, userId)
})

test('la frase de Dofus del menú del móvil se cambia en «Navegación»', async ({ page }) => {
  const text = 'Todos los huevos, paso a paso.'
  // La portada ya está guardada: el cambio tiene que tirarla.
  await page.request.get('/')
  const stored = await page.request.get('/')
  expect(stored.headers()['x-nextjs-cache']).toMatch(/^(HIT|STALE)$/)
  expect(await stored.text()).not.toContain(text)
  try {
    await page.goto('/admin/globals/navigation')
    // «Navegación» está en el pliegue «Ajustes» del menú, que se abre solo al estar dentro.
    const settings = page.locator('.ta-nav__fold').filter({ hasText: 'Ajustes' })
    await expect(settings.getByRole('link', { name: 'Navegación' })).toBeVisible()
    await page.getByRole('button', { name: 'Abrir todo' }).click()
    const field = page.locator('#field-sections__1__description')
    await expect(field).toHaveValue(navigationDefaults.sections[1]!.description)
    await field.fill(text)
    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(page.locator('.payload-toast-container')).toContainText('Se actualizó con éxito.')

    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/')
    await page.locator('.np[aria-controls="menu-dofus"]').click()
    await expect(page.locator('#menu-dofus .panel__d').filter({ hasText: text })).toBeVisible()
  } finally {
    const restored = await page.request.post('/api/globals/navigation', {
      data: { sections: navigationDefaults.sections, featuredDofus: [] },
    })
    expect(restored.ok()).toBe(true)
  }
})

// En un móvil la ficha de una guía no se sale de la pantalla: el selector de idioma, que con un
// solo idioma no sirve, y las migas de la cabecera la ensanchaban 76px.
test('a 390px la ficha de una guía del panel no desborda a lo ancho', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const found = await page.request.get(
    `/api/quest-guides?limit=1&depth=0&where[slug][equals]=${seedGuide.slug}`,
  )
  const { docs } = (await found.json()) as { docs: { id: number }[] }
  await page.goto(`/admin/collections/quest-guides/${docs[0]!.id}`)
  await expect(page.locator('.app-header__account')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})

// S1 y S2: el menú reparte por tarea y el buscador (Ctrl K) lleva a una guía, con teclado.
test('el menú va por tareas y Ctrl K busca una guía y la abre con Enter', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  await page.goto('/admin')
  const nav = page.getByRole('navigation', { name: 'Menú del panel' })
  await expect(nav.locator('.ta-nav__k')).toHaveText(['Escribir', 'Recursos'])
  await expect(nav.getByRole('link', { name: 'Guías de misiones' })).toBeVisible()
  await expect(nav.getByRole('button', { name: 'Datos del juego' })).toHaveAttribute(
    'aria-expanded',
    'false',
  )

  // El atajo escucha desde que el menú hidrata.
  await expect(nav.locator('.ta-find[data-ready]')).toBeVisible()
  await page.keyboard.press('ControlOrMeta+k')
  const dialog = page.getByRole('dialog', { name: 'Buscar en el panel' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('combobox').fill('SEIS pies')
  await expect(dialog.getByRole('option', { name: /Seis pies bajo tierra/ })).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/admin\/collections\/quest-guides\/\d+$/)
})
