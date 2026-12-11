import { expect, type APIRequestContext, type Page } from '@playwright/test'

import { CUENTAS_E2E } from './cuentas-server'
import { GOOD_PASSWORD, ORIGIN, freshEmail, mailFor } from './cuentas-api'

// Lo común de las pruebas E2E de las pantallas de /entrar (UX-3): un Turnstile de mentira en el
// navegador, los pasos de la interfaz y un registro por la API que ya manda `acceptTerms`.

/**
 * Sustituye el script de Turnstile por uno que da al instante el token de relleno de
 * Cloudflare, el único que acepta su secreto de pruebas: la prueba no espera a la red del
 * widget y el servidor sigue comprobando ese token de verdad.
 */
export async function stubTurnstile(page: Page): Promise<void> {
  await page.route('https://challenges.cloudflare.com/turnstile/v0/api.js*', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `window.turnstile = {
        render(el, options) {
          setTimeout(() => options.callback(${JSON.stringify(CUENTAS_E2E.turnstileToken)}), 0)
          return 'widget-e2e'
        },
        reset() {},
        remove() {},
      }`,
    }),
  )
}

/** Escribe en un campo por su etiqueta, como lo haría quien usa la pantalla. */
export async function fillField(page: Page, label: string | RegExp, value: string) {
  await page.getByLabel(label, { exact: typeof label === 'string' }).fill(value)
}

/** Registra por la API (con acceptTerms, como el formulario) y abre el enlace del correo. */
export async function registerVerified(
  client: APIRequestContext,
  email = freshEmail(),
  password = GOOD_PASSWORD,
): Promise<string> {
  const created = await client.post('/api/auth/sign-up/email', {
    headers: { 'x-captcha-response': CUENTAS_E2E.turnstileToken },
    data: { email, password, name: 'Aventurera de pruebas', acceptTerms: true },
  })
  expect(created.status()).toBe(200)
  const { url } = await mailFor(email, 'verification')
  expect(url.startsWith(`${ORIGIN}/api/auth/verify-email?token=`)).toBe(true)
  expect([200, 302]).toContain((await client.get(url, { maxRedirects: 0 })).status())
  return email
}
