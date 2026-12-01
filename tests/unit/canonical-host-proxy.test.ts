import { NextRequest } from 'next/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { proxy } from '@/proxy'

// La web pública vive en www. El dominio sin www responde 301 a la misma ruta en www, para
// que los buscadores vean un solo host. Cualquier otro host (las URL de Railway, localhost) sigue.

const fromHost = (host: string, path: string) =>
  new NextRequest(`http://10.0.0.5:8080${path}`, { headers: { host } })

describe('proxy y el host canónico', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('el dominio sin www va a www con un 301, con su ruta y su query', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://www.torrentearcano.com')
    const response = proxy(fromHost('torrentearcano.com', '/la-prueba?x=1'))

    expect(response.status).toBe(301)
    expect(response.headers.get('location')).toBe('https://www.torrentearcano.com/la-prueba?x=1')
  })

  it('una ruta que empieza con // o con \\ nunca sale del sitio', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://www.torrentearcano.com')

    for (const path of ['//evil.com/x', '/\\evil.com/x']) {
      const location = proxy(fromHost('torrentearcano.com', path)).headers.get('location')
      expect(location && new URL(location).host).toBe('www.torrentearcano.com')
    }
  })

  it('lee primero el host reenviado, como lo manda Railway', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://www.torrentearcano.com')
    const request = new NextRequest('http://10.0.0.5:8080/', {
      headers: { host: '10.0.0.5:8080', 'x-forwarded-host': 'TorrenteArcano.com' },
    })

    const response = proxy(request)

    expect(response.status).toBe(301)
    expect(response.headers.get('location')).toBe('https://www.torrentearcano.com/')
  })

  it('no toca www, la URL de Railway ni localhost', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://www.torrentearcano.com')

    for (const host of [
      'www.torrentearcano.com',
      'ta-web-production-7f45.up.railway.app',
      'localhost:3000',
    ]) {
      expect(proxy(fromHost(host, '/la-prueba')).headers.get('location')).toBeNull()
    }
  })

  it('no hace nada si el origen público no lleva www', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://ta-web-dev.up.railway.app')

    expect(proxy(fromHost('up.railway.app', '/')).headers.get('location')).toBeNull()
  })
})
