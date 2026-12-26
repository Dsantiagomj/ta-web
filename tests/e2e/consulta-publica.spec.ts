import { expect, test } from '@playwright/test'

// La CDN guarda una copia por dirección. Next le da al proxy la consulta ya escrita de nuevo, así
// que esto solo se ve con el servidor de verdad (src/lib/site/raw-query.ts).
for (const [asked, target] of [
  ['/api/juegos/clasificacion?&', '/api/juegos/clasificacion'],
  ['/api/juegos/clasificacion?&&', '/api/juegos/clasificacion'],
  ['/api/juegos/clasificacion?x=1', '/api/juegos/clasificacion'],
  ['/api/comentarios?&guide=1', '/api/comentarios?guide=1'],
  ['/api/comentarios?guide=%31', '/api/comentarios?guide=1'],
] as const) {
  test(`${asked} va a ${target}, que ya no redirige`, async ({ request }) => {
    const response = await request.get(asked, { maxRedirects: 0 })
    expect(response.status()).toBe(307)
    const { pathname, search } = new URL(response.headers().location!, response.url())
    expect(`${pathname}${search}`).toBe(target)
    expect((await request.get(target, { maxRedirects: 0 })).status()).not.toBe(307)
  })
}
