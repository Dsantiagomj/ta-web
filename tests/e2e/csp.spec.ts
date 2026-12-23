import { expect, test, type APIRequestContext, type Page } from '@playwright/test'

import { captureVisits } from './analytics-capture'
import { ANALYTICS_E2E } from './app-server'
import { watchViolations } from './csp-violations'
import { seedAchievement } from './seed/achievements'
import { seedChecklists } from './seed/checklists'
import { seedDofus } from './seed/dofus-guides'
import { seedGuide } from './seed/guides'

// SEC-2 y SEC-2b: la Content-Security-Policy que bloquea. El navegador lanza
// `securitypolicyviolation` por cada cosa que no carga, así que cada página se visita escuchando
// esos eventos: la política es buena si el uso normal del sitio no deja ninguno. Las del panel
// están en panel-csp.spec.ts (el panel va en su propio proyecto: Payload bloquea los documentos).

const CSP = 'content-security-policy'
const analyticsUrl = process.env.E2E_ANALYTICS_URL

/** Abre la página y espera a que termine de cargar lo suyo (imágenes, islas, índice de búsqueda). */
async function visit(page: Page, path: string) {
  const response = await page.goto(path, { waitUntil: 'load' })
  await page.waitForLoadState('networkidle')
  return response!
}

test.describe('la cabecera', () => {
  const documents = ['/', `/${seedGuide.slug}`, '/buscar?q=es', '/admin/login']

  for (const path of documents) {
    test(`${path}: lleva la política que bloquea y ya no la Report-Only`, async ({ request }) => {
      const headers = (await request.get(path)).headers()
      const policy = headers[CSP]
      expect(policy, path).toBeDefined()
      expect(policy).toContain("default-src 'self'")
      // Sin hashes ni nonces ni eval (cuentas-premium, L8 y L17).
      expect(policy).toContain("script-src 'self' 'unsafe-inline';")
      expect(policy).not.toMatch(/'sha\d+-|'nonce-|'unsafe-eval'/)
      expect(policy).toContain("frame-ancestors 'self'")
      expect(policy).toContain("object-src 'none'")
      // Una sola política: la Report-Only de SEC-2 ya no viaja al lado.
      expect(headers['content-security-policy-report-only']).toBeUndefined()
    })
  }

  test('en local no hay Sentry: sin directiva de informes', async ({ request }) => {
    const policy = (await request.get('/')).headers()[CSP]
    expect(policy).not.toContain('report-uri')
  })

  test('/_next/static solo lleva nosniff, sin la política', async ({ request }) => {
    const html = await (await request.get('/')).text()
    const script = html.match(/\/_next\/static\/[^"']+\.js/)?.[0]
    expect(script).toBeDefined()
    const headers = (await request.get(script!)).headers()
    expect(headers[CSP]).toBeUndefined()
    expect(headers['x-content-type-options']).toBe('nosniff')
  })

  test('la API y los archivos tampoco la llevan', async ({ request }) => {
    for (const path of [
      '/api/health',
      '/api/search/guides',
      '/img/marca/logo.png',
      '/robots.txt',
    ]) {
      const response = await request.get(path)
      expect(response.headers()[CSP], path).toBeUndefined()
    }
  })

  test('una redirección no la lleva', async ({ request }) => {
    const response = await request.get('/home', { maxRedirects: 0 })
    expect(response.status()).toBe(301)
    expect(response.headers()[CSP]).toBeUndefined()
  })
})

// S11: la cabecera la pone el proxy, que corre antes de la caché de las páginas guardadas: no las
// vuelve dinámicas. Cada tipo de página ISR sigue respondiendo HIT en la segunda petición, con la
// política y también con una cookie de sesión de miembro delante.
test.describe('las páginas guardadas (ISR) siguen guardadas', () => {
  const pages = {
    inicio: '/',
    'guía de misión': `/${seedGuide.slug}`,
    logro: `/${seedAchievement.slug}`,
    metalogro: `/${seedAchievement.group.slug}`,
    'guía de Dofus': `/${seedDofus.ocre.slug}`,
    checklist: `/${seedChecklists.nebuloso.slug}`,
  }

  for (const [name, path] of Object.entries(pages)) {
    test(`${name} (${path}): HIT en la segunda petición, con la política`, async ({ request }) => {
      await request.get(path)
      const second = await request.get(path)
      expect(second.status()).toBe(200)
      expect(second.headers()['x-nextjs-cache']).toBe('HIT')
      expect(second.headers()[CSP]).toContain("default-src 'self'")
      expect(second.headers()['cache-control']).toMatch(/s-maxage=\d+/)
      expect(second.headers()['set-cookie']).toBeUndefined()
    })

    test(`${name} (${path}): con una cookie de sesión de miembro sigue en HIT`, async ({
      request,
    }) => {
      await request.get(path)
      const withCookie = await request.get(path, { headers: { cookie: 'ta-session=una-sesion' } })
      expect(withCookie.headers()['x-nextjs-cache']).toBe('HIT')
      expect(withCookie.headers()[CSP]).toContain("default-src 'self'")
    })
  }
})

test.describe('el uso normal del sitio no deja violaciones', () => {
  const pages = {
    inicio: '/',
    'guía de misión': `/${seedGuide.slug}`,
    logro: `/${seedAchievement.slug}`,
    'guía de Dofus': `/${seedDofus.ocre.slug}`,
    checklist: `/${seedChecklists.nebuloso.slug}`,
    '/buscar': '/buscar?q=es',
    '/guias-dofus': '/guias-dofus',
    '/metalogros': '/metalogros',
    '/checklists': '/checklists',
    '/novedades': '/novedades',
  }

  for (const [name, path] of Object.entries(pages)) {
    test(`${name} (${path})`, async ({ page }) => {
      const violations = await watchViolations(page)
      const response = await visit(page, path)
      expect(response.headers()[CSP]).toBeDefined()
      expect(violations).toEqual([])
    })
  }

  test('una checklist: marcar una misión, recargar y abrir la búsqueda', async ({ page }) => {
    const violations = await watchViolations(page)
    const response = await visit(page, `/${seedChecklists.nebuloso.slug}`)
    expect(response.headers()[CSP]).toBeDefined()
    const button = page
      .locator('article#paso-1 .ck-q', {
        has: page.locator('.ck-q__t', { hasText: seedGuide.title }),
      })
      .locator('[data-q-hit]')
    await button.click()
    await expect(button).toHaveAttribute('aria-pressed', 'true')
    await page.reload({ waitUntil: 'load' })
    await page.waitForLoadState('networkidle')
    await expect(button).toHaveAttribute('aria-pressed', 'true')
    expect(violations).toEqual([])
  })

  test('la búsqueda de la portada llama a su propio índice', async ({ page }) => {
    const violations = await watchViolations(page)
    const response = await visit(page, '/')
    expect(response.headers()[CSP]).toBeDefined()
    const field = page.getByRole('combobox', { name: '¿Qué misión estás haciendo?' })
    await field.fill('seis')
    await expect(page.getByRole('listbox', { name: 'Resultados' })).toBeVisible()
    await page.waitForLoadState('networkidle')
    expect(violations).toEqual([])
  })

  test('el vídeo: al pulsar la fachada se incrusta YouTube sin cookies, que la política permite', async ({
    page,
  }) => {
    // Sin red: el reproductor se sustituye por una página vacía; lo que se prueba es que la
    // política deja enmarcar ese origen.
    await page.route('https://www.youtube-nocookie.com/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<p>reproductor</p>' }),
    )
    const violations = await watchViolations(page)
    const response = await visit(page, `/${seedGuide.slug}`)
    expect(response.headers()[CSP]).toBeDefined()
    await page.getByRole('link', { name: `Ver el vídeo: ${seedGuide.video.title}` }).click()
    const player = page.locator('iframe.video__player')
    await expect(player).toBeAttached()
    await expect(player).toHaveAttribute('src', /^https:\/\/www\.youtube-nocookie\.com\/embed\//)
    // El contenido del marco solo aparece si la política lo permite. No se espera a
    // `networkidle`: con el marco recién puesto, a veces no llegaba nunca.
    await expect(page.frameLocator('iframe.video__player').getByText('reproductor')).toBeVisible()
    expect(violations).toEqual([])
  })
})

test.describe('con Umami encendido', () => {
  test.skip(!!process.env.SMOKE_BASE_URL, 'El servidor con Umami solo arranca en local')

  test('connect-src abre el Umami configurado y la visita sale sin violaciones', async ({
    page,
    request,
  }: {
    page: Page
    request: APIRequestContext
  }) => {
    const document = await request.get(`${analyticsUrl}/${seedGuide.slug}`)
    expect(document.headers()[CSP]).toContain(`connect-src 'self' ${ANALYTICS_E2E.host};`)

    const visits = await captureVisits(page)
    const violations = await watchViolations(page)
    const response = await visit(page, `${analyticsUrl}/${seedGuide.slug}`)
    expect(response.headers()[CSP]).toContain(ANALYTICS_E2E.host)
    await expect.poll(() => visits.length).toBe(1)
    expect(violations).toEqual([])
  })
})
