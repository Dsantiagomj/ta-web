import { expect, test } from '@playwright/test'

import { indexTextDefaults, siteSettingsDefaults } from '../../src/lib/site-copy/defaults.ts'
import { logInPanel, openTab, releaseLocks } from './panel-helpers.ts'
import { E2E_PANEL_USER_2 } from './seed/guides.ts'

// «Ajustes del sitio» y «Portada e índices», en «Ajustes»: Torre cambia un texto en el panel y
// la web lo enseña en la siguiente visita, sin esperar a la caché. Cada prueba deja el texto
// de siempre al acabar. Van con textos que ninguna otra prueba mira, porque el resto de
// archivos corre a la vez.

let userId: number

test.beforeEach(async ({ page }) => {
  userId = await logInPanel(page, E2E_PANEL_USER_2)
})

test.afterEach(async ({ page }) => {
  await releaseLocks(page, userId)
})

test('el título del Discord del pie se cambia en «Ajustes del sitio»', async ({ page }) => {
  const text = 'Ven al Discord'
  try {
    await page.goto('/admin/globals/site-settings')
    await openTab(page.locator('.tabs-field__tab-button', { hasText: 'Pie de página' }))
    const field = page.getByLabel('Discord: título')
    await expect(field).toHaveValue(siteSettingsDefaults.footer.discordTitle)
    await field.fill(text)
    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(page.locator('.payload-toast-container')).toContainText('Se actualizó con éxito.')

    await page.goto('/')
    await expect(page.locator('.ft-btn--discord')).toContainText(text)
  } finally {
    const restored = await page.request.post('/api/globals/site-settings', {
      data: { footer: { discordTitle: siteSettingsDefaults.footer.discordTitle } },
    })
    expect(restored.ok()).toBe(true)
  }
  await page.goto('/')
  await expect(page.locator('.ft-btn--discord')).toContainText(
    siteSettingsDefaults.footer.discordTitle,
  )
})

test('el título de /checklists en Google se cambia en «Portada e índices»', async ({ page }) => {
  const title = 'Las checklists de Torre'
  const { seo } = indexTextDefaults.checklists
  try {
    const saved = await page.request.post('/api/globals/index-texts', {
      data: { checklists: { seo: { title } } },
    })
    expect(saved.ok()).toBe(true)
    await page.goto('/checklists')
    await expect(page).toHaveTitle(title)
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', title)
  } finally {
    const restored = await page.request.post('/api/globals/index-texts', {
      data: { checklists: { seo: { title: seo.title } } },
    })
    expect(restored.ok()).toBe(true)
  }
  await page.goto('/checklists')
  await expect(page).toHaveTitle(seo.title)
})

test('los dos globales están en «Ajustes», con sus pestañas', async ({ page }) => {
  await page.goto('/admin/globals/index-texts')
  // El pliegue «Ajustes» del menú se abre solo al estar dentro, y marca la página abierta.
  const settings = page.locator('.ta-nav__fold').filter({ hasText: 'Ajustes' })
  await expect(settings.getByRole('link', { name: 'Ajustes del sitio' })).toBeVisible()
  await expect(settings.getByRole('link', { name: 'Portada e índices' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await expect(page.locator('.tabs-field__tab-button')).toHaveText([
    'Portada',
    'Metalogros',
    'Guías de Dofus',
    'Checklists',
  ])
  await expect(page.getByLabel('Antetítulo').first()).toHaveValue(indexTextDefaults.home.eyebrow)
})
