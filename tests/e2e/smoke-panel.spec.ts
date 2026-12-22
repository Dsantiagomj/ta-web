import { expect, test } from '@playwright/test'

// Con el panel en su propio host (SMOKE_PANEL_URL, PANEL_URL de la web), el host del sitio ya
// no sirve el panel ni sus rutas de acceso. Sin Access ni cookies: solo lo que ve cualquiera.
// Sin SMOKE_PANEL_URL (dev, local) el panel comparte host con el sitio y no hay nada que mirar.
const panelURL = process.env.SMOKE_PANEL_URL?.trim().replace(/\/+$/, '')

test.describe('el sitio no sirve el panel @smoke', () => {
  test.skip(!panelURL, 'El panel comparte host con el sitio')

  // 308 de la app, o 301 de la regla de Cloudflare que manda /admin directo al panel.
  test('/admin y /vista-previa van al host del panel', async ({ request }) => {
    for (const path of ['/admin', '/admin/collections/users', '/vista-previa?slug=x']) {
      const response = await request.get(path, { maxRedirects: 0 })

      expect([301, 308], path).toContain(response.status())
      expect(response.headers()['location'], path).toBe(`${panelURL}${path}`)
    }
  })

  test('las rutas de acceso de Payload no existen en el sitio', async ({ request }) => {
    for (const path of ['/api/users/login', '/api/users/me', '/api/graphql']) {
      const response = await request.post(path, { data: {}, maxRedirects: 0 })

      expect(response.status(), path).toBe(404)
      expect(response.headers()['set-cookie'], path).toBeUndefined()
    }
  })

  test('la API REST de Payload no existe en el sitio; la de las páginas sí', async ({
    request,
  }) => {
    for (const path of ['/api/quest-guides', '/api/globals/navigation']) {
      const response = await request.get(path, { maxRedirects: 0 })

      expect(response.status(), path).toBe(404)
    }
    const index = await request.get('/api/search/guides')
    expect(index.status()).toBe(200)
  })
})
