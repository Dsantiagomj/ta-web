import { expect, test } from '@playwright/test'

// Con el panel en su propio host (SMOKE_PANEL_URL, PANEL_URL de la web), el host del sitio ya
// no sirve el panel ni sus rutas de acceso. Sin Access ni cookies: solo lo que ve cualquiera.
// Sin SMOKE_PANEL_URL (dev, local) el panel comparte host con el sitio y no hay nada que mirar.
const panelURL = process.env.SMOKE_PANEL_URL?.trim()

test.describe('el sitio no sirve el panel @smoke', () => {
  test.skip(!panelURL, 'El panel comparte host con el sitio')

  test('/admin y /vista-previa van al host del panel con un 308', async ({ request }) => {
    for (const path of ['/admin', '/admin/collections/users', '/vista-previa?slug=x']) {
      const response = await request.get(path, { maxRedirects: 0 })

      expect(response.status(), path).toBe(308)
      expect(response.headers()['location'], path).toBe(`${panelURL}${path}`)
    }
  })

  test('las rutas de acceso de Payload no existen en el sitio', async ({ request }) => {
    for (const path of ['/api/users/login', '/api/users/me']) {
      const response = await request.post(path, { data: {}, maxRedirects: 0 })

      expect(response.status(), path).toBe(404)
      expect(response.headers()['set-cookie'], path).toBeUndefined()
    }
  })
})
