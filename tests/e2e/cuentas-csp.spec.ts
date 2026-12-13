import { expect, test, type Page } from '@playwright/test'

import { watchViolations } from './csp-violations'
import { signedInBrowser } from './fixtures/cuentas-personaje'
import { seedGuide } from './seed/guides'

// SEC-2b: la Content-Security-Policy bloquea, así que las pantallas de las cuentas y los
// comentarios se visitan escuchando `securitypolicyviolation`, como el resto del sitio en
// csp.spec.ts. Contra el servidor con las cuentas encendidas (el de `cuentas`): /entrar carga
// Turnstile de challenges.cloudflare.com, el único script de fuera que abre la política.

const CSP = 'content-security-policy'
const GUIDE = `/${seedGuide.slug}`

async function visit(page: Page, path: string) {
  const response = await page.goto(path, { waitUntil: 'load' })
  await page.waitForLoadState('networkidle')
  return response!
}

test.describe('las cuentas con la política que bloquea', () => {
  test('/entrar y el registro con Turnstile, sin violaciones', async ({ page }) => {
    const violations = await watchViolations(page)
    // Turnstile sigue hablando con Cloudflare mientras el widget vive: aquí no se espera a
    // `networkidle`, sino a que el marco del widget aparezca.
    for (const path of ['/entrar', '/entrar/registro']) {
      const response = await page.goto(path, { waitUntil: 'load' })
      expect(response!.headers()[CSP], path).toContain('https://challenges.cloudflare.com')
    }
    // El script de Turnstile corrió y su marco cargó: los dos pasaron la política. El marco va
    // en un shadow root cerrado, así que se busca entre los marcos de la página, no en el DOM.
    await page.waitForFunction(() => 'turnstile' in window)
    await expect
      .poll(
        () => page.frames().some((frame) => frame.url().includes('challenges.cloudflare.com')),
        {
          timeout: 15_000,
        },
      )
      .toBe(true)
    expect(violations).toEqual([])
  })

  test('un miembro en /cuenta y comentando una guía, sin violaciones', async ({
    playwright,
    browser,
  }) => {
    const { context, page } = await signedInBrowser(playwright, browser)
    const violations = await watchViolations(page)

    expect((await visit(page, '/cuenta')).headers()[CSP]).toContain("default-src 'self'")

    await visit(page, GUIDE)
    const section = page.locator('#comentarios')
    await section.scrollIntoViewIfNeeded()
    const text = `Sin violaciones ${Date.now()}`
    await section.getByLabel('Tu comentario').fill(text)
    await section.getByRole('button', { name: 'Publicar' }).click()
    await expect(section.getByRole('listitem').filter({ hasText: text })).toBeVisible()

    expect(violations).toEqual([])
    await context.close()
  })
})
