import { expect, test } from '@playwright/test'

// OPS-2 (cuentas-premium, S11): después de cada despliegue, comprueba contra la URL real que
// ninguna capa (Cloudflare, la CDN de Railway, Next) guarda una respuesta de miembro y que una
// cookie de sesión no cambia las páginas públicas. Vale con las cuentas apagadas (404) y
// encendidas: en los dos casos la respuesta es privada y sin caché. Solo lee.

const PRIVATE_ENDPOINTS = [
  '/api/me',
  '/api/progress',
  '/api/auth/get-session',
  '/api/comentarios/miembro?guide=1',
]

// Una cookie de sesión inventada, con los nombres que usa Better Auth con y sin https, y el
// indicio de sesión que la acompaña (src/lib/site/session-hint.ts).
const MEMBER_COOKIE = 'ta-session=sesion.falsa; __Secure-ta-session=sesion.falsa; ta-member=1'

for (const path of PRIVATE_ENDPOINTS) {
  test(`${path} responde privado y sin caché, también la segunda vez @smoke`, async ({
    request,
  }) => {
    for (let attempt = 0; attempt < 2; attempt++) {
      const response = await request.get(path, { headers: { cookie: MEMBER_COOKIE } })
      expect(response.status()).toBeLessThan(500)
      const headers = response.headers()
      expect(headers['cache-control'] ?? '').toMatch(/private/)
      expect(headers['cache-control'] ?? '').toMatch(/no-store/)
      // Cloudflare no puede haberla servido desde su caché.
      expect(headers['cf-cache-status'] ?? 'DYNAMIC').not.toMatch(/HIT/)
    }
  })
}

test('con cookie de sesión, la portada no pone cookies ni se vuelve privada @smoke', async ({
  request,
}) => {
  const response = await request.get('/', { headers: { cookie: MEMBER_COOKIE } })
  expect(response.status()).toBe(200)
  const headers = response.headers()
  expect(headers['set-cookie']).toBeUndefined()
  expect(headers['cache-control'] ?? '').not.toMatch(/private|no-store/)
  expect(headers.vary ?? '').not.toMatch(/cookie/i)
})
