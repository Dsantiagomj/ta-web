import { expect, test } from '@playwright/test'

import { logInPanel, openTab, releaseLocks } from './panel-helpers.ts'
import { E2E_PANEL_USER_2 } from './seed/guides.ts'

// El aviso de Torre en la portada (DESIGN.md, Home: Torre's notice): Torre lo escribe en la
// pestaña Aviso de «Ajustes del sitio», sale como un bocadillo sobre su pregunta y quien lo
// cierra no lo vuelve a ver. Cada prueba lo deja desactivado al acabar. Va en el proyecto
// «panel» (de uno en uno): abre «Ajustes del sitio», como panel-textos.spec.ts.

const text = '¡Ya están disponibles las misiones de La Fuente!'
const off = { active: false, text: '', url: '', label: '', startsAt: null, endsAt: null }

let userId: number

test.beforeEach(async ({ page }) => {
  userId = await logInPanel(page, E2E_PANEL_USER_2)
})

test.afterEach(async ({ page }) => {
  await releaseLocks(page, userId)
})

test('el aviso sale sobre la pregunta de Torre y, cerrado, no vuelve', async ({ page }) => {
  try {
    const saved = await page.request.post('/api/globals/site-settings', {
      data: { notice: { active: true, text, url: '/buscar', label: 'Ver misiones' } },
    })
    expect(saved.ok()).toBe(true)

    await page.goto('/')
    const bubble = page.getByRole('complementary', { name: 'Aviso de Torre' })
    await expect(bubble).toBeVisible()
    await expect(bubble).toContainText(text)
    await expect(bubble.getByRole('link', { name: 'Ver misiones' })).toHaveAttribute(
      'href',
      '/buscar',
    )

    await bubble.getByRole('button', { name: 'Cerrar el aviso' }).click()
    await expect(bubble).toBeHidden()

    // En la siguiente visita el script del <head> lo esconde antes de pintarlo.
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-notice-closed', /^[a-z0-9]+$/)
    await expect(page.locator('.ask-news')).toBeHidden()
  } finally {
    const restored = await page.request.post('/api/globals/site-settings', {
      data: { notice: off },
    })
    expect(restored.ok()).toBe(true)
  }
  await page.goto('/')
  await expect(page.locator('.ask-news')).toHaveCount(0)
})

test('el panel tiene la pestaña Aviso con sus campos', async ({ page }) => {
  await page.goto('/admin/globals/site-settings')
  await openTab(page.locator('.tabs-field__tab-button', { hasText: 'Aviso' }))
  await expect(page.getByRole('checkbox', { name: 'Activo' })).toBeVisible()
  for (const label of ['Texto', 'Enlace', 'Texto del enlace', 'Desde', 'Hasta']) {
    await expect(page.getByRole('textbox', { name: label, exact: true }), label).toBeVisible()
  }
})
