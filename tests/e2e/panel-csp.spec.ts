import { expect, test, type Page } from '@playwright/test'

import { watchViolations } from './csp-violations'
import { docId, logInPanel, releaseLocks } from './panel-helpers'
import { seedAchievement } from './seed/achievements'
import { E2E_PANEL_USER_2, seedGuide } from './seed/guides'

// SEC-2: el panel de Payload y su vista previa en vivo, con la política en Report-Only. Va en el
// proyecto `panel` (un archivo cada vez): Payload bloquea los documentos que una cuenta abre.
// Lo que carga la página pública está en csp.spec.ts.

const CSP = 'content-security-policy-report-only'

// Payload pide el avatar de la cuenta a gravatar.com con el hash del correo (admin.avatar vale
// 'gravatar' si no se cambia, src/payload.config.ts). No es un origen legítimo: manda a un
// tercero un dato personal de las editoras, así que la política no lo abre. Mientras
// admin.avatar no sea 'default' esas peticiones se informan: aquí se apartan para que el resto
// del panel se vigile, y el test fixme de abajo se activa al quitarlas.
const GRAVATAR = 'https://www.gravatar.com/avatar/'
const isGravatar = (violation: string) => violation.includes(GRAVATAR)
const others = (violations: string[]) => violations.filter((violation) => !isGravatar(violation))

async function settle(page: Page, path: string) {
  const response = await page.goto(path, { waitUntil: 'load' })
  await page.waitForLoadState('networkidle')
  return response!
}

test.describe('el panel con la política Report-Only', () => {
  test.describe.configure({ mode: 'serial' })
  let userId: number

  test.afterEach(async ({ page }) => {
    if (userId) await releaseLocks(page, userId)
  })

  test('el inicio de sesión: la cabecera y ninguna violación', async ({ page }) => {
    const violations = await watchViolations(page)
    const response = await settle(page, '/admin/login')
    expect(response.headers()[CSP]).toContain("default-src 'self'")
    expect(violations).toEqual([])
  })

  test('el panel, una lista y un documento: ninguna violación', async ({ page }) => {
    userId = await logInPanel(page, E2E_PANEL_USER_2)
    const id = await docId(page, 'quest-guides', seedGuide.slug)
    const violations = await watchViolations(page)

    for (const path of [
      '/admin',
      '/admin/collections/quest-guides',
      `/admin/collections/quest-guides/${id}`,
      '/admin/guia',
      '/admin/account',
      '/admin/collections/media',
      '/admin/collections/media/create',
    ]) {
      const response = await settle(page, path)
      expect(response.headers()[CSP], path).toContain("default-src 'self'")
    }
    expect(others(violations)).toEqual([])
  })

  test.fixme('el panel no manda el hash del correo de la cuenta a Gravatar', async ({ page }) => {
    userId = await logInPanel(page, E2E_PANEL_USER_2)
    const violations = await watchViolations(page)
    await settle(page, '/admin')
    expect(violations.filter(isGravatar)).toEqual([])
  })

  test('la vista previa en vivo enmarca la web propia sin violaciones', async ({ page }) => {
    userId = await logInPanel(page, E2E_PANEL_USER_2)
    const id = await docId(page, 'achievement-pages', seedAchievement.previous.slug)
    const violations = await watchViolations(page)

    await page.setViewportSize({ width: 1440, height: 900 })
    await settle(page, `/admin/collections/achievement-pages/${id}`)
    // Un clic antes de que el panel se monte se pierde: se reintenta hasta que abre.
    await expect(async () => {
      if (!(await page.locator('.live-preview-toggler--active').isVisible())) {
        await page.locator('.live-preview-toggler').click()
      }
      await expect(page.locator('.live-preview-toolbar-controls')).toBeVisible({ timeout: 1500 })
    }).toPass()
    const frame = page.locator('iframe#live-preview-iframe')
    await expect(frame).toHaveAttribute('src', /\/vista-previa/, { timeout: 20_000 })
    // La web enmarcada carga y se pinta: sin la política en el marco no habría nada que contar.
    await expect(page.frameLocator('iframe#live-preview-iframe').locator('main')).toBeVisible()
    await page.waitForLoadState('networkidle')
    expect(others(violations)).toEqual([])
  })
})
