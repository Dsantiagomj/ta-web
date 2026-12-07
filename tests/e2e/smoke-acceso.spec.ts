import { expect, test } from '@playwright/test'

import { accessHeaders, sendAccessToken, withoutAccessSecret } from './cloudflare-access'
import { expectSecurityHeaders } from './security-headers'

// En producción, Cloudflare Access está delante de /admin: el smoke entra con el service
// token (SMOKE_CF_ACCESS_CLIENT_ID y SMOKE_CF_ACCESS_CLIENT_SECRET). Sin él, Access
// redirige a su pantalla de acceso y la URL deja de ser /admin.
//
// Sin traza en este archivo: la de un reintento guardaría las cabeceras con el secreto, y CI
// sube el informe si falla. La traza solo se puede cambiar por archivo, no por bloque.
test.use({ trace: 'off' })

test('el panel de Payload responde en /admin @smoke', async ({ page, baseURL }) => {
  await sendAccessToken(page, baseURL)
  const response = await page.goto('/admin')

  expect(response?.status()).toBeLessThan(400)
  // Sin usuarios, Payload pide crear el primero; con ellos, iniciar sesión.
  await expect(page).toHaveURL(/\/admin(\/create-first-user|\/login)?/)
  // El panel sigue pidiendo sus scripts: sin esto, una petición a medias dentro del manejador
  // falla al terminar el test («route.fetch: Test ended»).
  await page.unrouteAll({ behavior: 'ignoreErrors' })
})

// Sin redirecciones: el token solo va a /admin/login, que responde sin saltar.
test('el panel lleva las cabeceras de seguridad @smoke', async ({ request }) => {
  // Un fallo de red traería las cabeceras en su «Call log»: el error sale sin el secreto.
  const response = await withoutAccessSecret(() =>
    request.get('/admin/login', { headers: accessHeaders(), maxRedirects: 0 }),
  )

  expect(response.status()).toBe(200)
  expectSecurityHeaders(response.headers(), '/admin/login')
  // La política en Report-Only (SEC-2) también va en el panel.
  expect(response.headers()['content-security-policy-report-only']).toContain(
    "script-src 'self' 'unsafe-inline';",
  )
})
