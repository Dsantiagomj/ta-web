import { NextRequest } from 'next/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { CSP_HEADER } from '@/lib/site/csp'
import { proxy } from '@/proxy'

// SEC-2 y SEC-2b: la Content-Security-Policy que bloquea la pone el proxy, que corre en cada
// petición y lee UMAMI_HOST y SENTRY_DSN del entorno de ejecución (next.config evalúa headers()
// al compilar y no los vería). Poner una cabecera aquí no vuelve dinámica ninguna página: el
// proxy corre antes de la caché de las páginas guardadas (ISR), y tests/e2e/csp.spec.ts lo prueba.

const request = (path: string) => new NextRequest(`http://localhost:3000${path}`)

describe('proxy y la Content-Security-Policy', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('los documentos llevan la cabecera que bloquea y ya no la Report-Only', async () => {
    for (const path of ['/', '/seis-pies-bajo-tierra', '/admin']) {
      const response = await proxy(request(path))
      expect(response.headers.get('content-security-policy'), path).toContain("default-src 'self'")
      expect(response.headers.get('content-security-policy-report-only'), path).toBeNull()
    }
  })

  it('Turnstile solo entra en script-src de /entrar y de lo que cuelga de ella', async () => {
    const turnstile = 'https://challenges.cloudflare.com'
    const scriptSrc = async (path: string) =>
      (await proxy(request(path))).headers
        .get(CSP_HEADER)!
        .split('; ')
        .find((directive) => directive.startsWith('script-src'))!
    for (const path of ['/entrar', '/entrar/registro']) {
      expect(await scriptSrc(path), path).toContain(turnstile)
    }
    for (const path of ['/', '/entrar-x']) {
      expect(await scriptSrc(path), path).not.toContain(turnstile)
    }
  })

  it('/_next/static, la API y los archivos no la llevan', async () => {
    for (const path of [
      '/_next/static/chunks/main.js',
      '/api/health',
      '/robots.txt',
      '/img/x.png',
    ]) {
      const response = await proxy(request(path))
      expect(response.headers.get(CSP_HEADER), path).toBeNull()
    }
  })

  it('lee el entorno en cada petición: cambiar UMAMI_HOST no pide un build', async () => {
    const websiteId = '0a1b2c3d-0000-4000-8000-0123456789ab'
    vi.stubEnv('UMAMI_WEBSITE_ID', websiteId)

    vi.stubEnv('UMAMI_HOST', 'https://umami-a.example.com')
    const first = (await proxy(request('/'))).headers.get(CSP_HEADER)
    vi.stubEnv('UMAMI_HOST', 'https://umami-b.example.com')
    const second = (await proxy(request('/'))).headers.get(CSP_HEADER)

    expect(first).toContain("connect-src 'self' https://umami-a.example.com;")
    expect(second).toContain("connect-src 'self' https://umami-b.example.com;")
  })

  it('las redirecciones y el 403 a un rastreador no la llevan: no son documentos', async () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://www.torrentearcano.com')
    const redirect = await proxy(
      new NextRequest('http://10.0.0.5:8080/la-prueba', {
        headers: { host: 'torrentearcano.com' },
      }),
    )
    expect(redirect.status).toBe(301)
    expect(redirect.headers.get(CSP_HEADER)).toBeNull()

    const blocked = await proxy(
      new NextRequest('http://localhost:3000/metalogros', {
        headers: { 'user-agent': 'Mozilla/5.0 (compatible; AhrefsBot/7.0)' },
      }),
    )
    expect(blocked.status).toBe(403)
    expect(blocked.headers.get(CSP_HEADER)).toBeNull()
  })

  it('la página 410 de una URL antigua sí es un documento y la lleva', async () => {
    const response = await proxy(request('/cart'))
    expect(response.status).toBe(410)
    expect(response.headers.get(CSP_HEADER)).toContain("default-src 'self'")
  })

  it('no toca lo que ya hacía: la puerta de dev sigue poniendo noindex', async () => {
    vi.stubEnv('APP_ENV', 'dev')
    const response = await proxy(request('/'))
    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow')
    expect(response.headers.get(CSP_HEADER)).toContain("default-src 'self'")
  })
})
