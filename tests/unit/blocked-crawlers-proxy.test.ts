import { NextRequest } from 'next/server'
import { describe, expect, it } from 'vitest'

import { isBlockedCrawler } from '@/lib/dev-gate/robots'
import { proxy } from '@/proxy'

const AHREFS = 'Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)'
const SEMRUSH_LOWER = 'mozilla/5.0 (compatible; semrushbot/7~bl; +http://www.semrush.com/bot.html)'
const GOOGLEBOT = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'
const BROWSER =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36'

const request = (path: string, userAgent?: string) =>
  new NextRequest(`http://localhost:3000${path}`, {
    headers: userAgent === undefined ? {} : { 'user-agent': userAgent },
  })

describe('isBlockedCrawler', () => {
  it('reconoce los rastreadores de robots.txt sin importar mayúsculas', () => {
    expect(isBlockedCrawler(AHREFS)).toBe(true)
    expect(isBlockedCrawler(SEMRUSH_LOWER)).toBe(true)
  })

  it('deja pasar a los buscadores y a los navegadores', () => {
    expect(isBlockedCrawler(GOOGLEBOT)).toBe(false)
    expect(isBlockedCrawler(BROWSER)).toBe(false)
  })

  // La CDN de Railway revalida las páginas sin agente de usuario (medido en producción el
  // 2026-12-03: peticiones condicionales, 304, desde sus servidores).
  it('deja pasar las peticiones sin agente de usuario', () => {
    expect(isBlockedCrawler(null)).toBe(false)
    expect(isBlockedCrawler('')).toBe(false)
  })
})

describe('proxy y los rastreadores bloqueados', () => {
  it('responde 403 sin guardar nada a un rastreador bloqueado', async () => {
    const response = await proxy(request('/metalogros', AHREFS))

    expect(response.status).toBe(403)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })

  it('también en la API y en los archivos', async () => {
    expect((await proxy(request('/api/search/guides', SEMRUSH_LOWER))).status).toBe(403)
    expect((await proxy(request('/img/logo.png', AHREFS))).status).toBe(403)
  })

  it('les deja leer robots.txt, que es donde se les dice que no entren', async () => {
    const response = await proxy(request('/robots.txt', AHREFS))

    expect(response.status).toBe(200)
  })

  it('a un buscador, a un navegador y a una petición sin agente no les cambia nada', async () => {
    for (const userAgent of [GOOGLEBOT, BROWSER, undefined]) {
      const response = await proxy(request('/robots.txt', userAgent))
      expect(response.status, String(userAgent)).toBe(200)
    }
  })
})
