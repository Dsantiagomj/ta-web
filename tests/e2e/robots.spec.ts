import { expect, test } from '@playwright/test'

// Fuera de dev: se indexa la web, salvo el panel, y no hay cabecera noindex. Los rastreadores
// bloqueados (src/lib/dev-gate/robots.ts) tienen su propio bloque, que les cierra toda la web.
test('robots.txt permite indexar la web y deja fuera el panel', async ({ request }) => {
  const response = await request.get('/robots.txt')

  expect(response.status()).toBe(200)
  const [everyone, blocked] = (await response.text()).split(/\n\s*\n/)
  expect(everyone).toMatch(/^User-Agent: \*$/m)
  expect(everyone).toMatch(/^Allow: \/$/m)
  expect(everyone).toMatch(/^Disallow: \/admin$/m)
  expect(everyone).not.toMatch(/^Disallow: \/$/m)
  // SA-21: /entrar y /cuenta se rastrean para que el buscador lea su noindex.
  expect(everyone).not.toMatch(/^Disallow: \/(entrar|cuenta)/m)

  expect(blocked).toMatch(/^User-Agent: AhrefsBot$/m)
  expect(blocked).toMatch(/^User-Agent: Amazonbot$/m)
  expect(blocked).toMatch(/^User-Agent: GPTBot$/m)
  expect(blocked).toMatch(/^Disallow: \/$/m)
  expect(blocked).not.toMatch(/^User-Agent: (\*|Googlebot|bingbot)$/im)
})

test('la portada no lleva X-Robots-Tag fuera de dev', async ({ request }) => {
  const response = await request.get('/')

  expect(response.status()).toBe(200)
  expect(response.headers()['x-robots-tag']).toBeUndefined()
})
