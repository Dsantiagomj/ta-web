import { NextRequest } from 'next/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { proxy } from '@/proxy'

// El panel en su propio host (src/lib/site/panel-host.ts): el sitio no guarda ni acepta la
// sesión del panel, y el panel no sirve páginas públicas.

const SITE = 'https://www.torrentearcano.com'
const PANEL = 'https://panel.torrentearcano.com'

const from = (host: string, path: string, init: { cookie?: string; method?: string } = {}) =>
  new NextRequest(`http://10.0.0.5:8080${path}`, {
    method: init.method,
    headers: { host, ...(init.cookie ? { cookie: init.cookie } : {}) },
  })

const withPanel = () => {
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', SITE)
  vi.stubEnv('PANEL_URL', PANEL)
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('proxy en el host del sitio, con PANEL_URL', () => {
  it('/admin y /vista-previa van al panel con un 308, con su ruta y su query', async () => {
    withPanel()
    for (const path of ['/admin/collections/pages?limit=5', '/vista-previa?slug=una-guia']) {
      const response = await proxy(from('www.torrentearcano.com', path))

      expect(response.status, path).toBe(308)
      expect(response.headers.get('location'), path).toBe(`${PANEL}${path}`)
    }
  })

  it('la ruta de un POST a /admin también va con 308, que conserva el método', async () => {
    withPanel()
    const response = await proxy(
      from('www.torrentearcano.com', '/admin/logout', { method: 'POST' }),
    )

    expect(response.status).toBe(308)
  })

  it('las rutas de acceso de Payload no existen en el host del sitio', async () => {
    withPanel()
    for (const path of ['/api/users/login', '/api/users/me', '/api/users/forgot-password']) {
      const response = await proxy(from('www.torrentearcano.com', path, { method: 'POST' }))

      expect(response.status, path).toBe(404)
      expect(response.headers.get('x-middleware-next'), path).toBeNull()
    }
  })

  it('la API REST de Payload no existe en el host del sitio, y el 404 no se guarda', async () => {
    withPanel()
    for (const path of ['/api/quest-guides', '/api/globals/navigation', '/api/media/12']) {
      const response = await proxy(from('www.torrentearcano.com', path))

      expect(response.status, path).toBe(404)
      expect(response.headers.get('cache-control'), path).toBe('private, no-store')
      expect(response.headers.get('x-middleware-next'), path).toBeNull()
    }
  })

  it('la API de las páginas sigue llegando a la app', async () => {
    withPanel()
    for (const path of ['/api/search/guides', '/api/checklists/nebuloso/details', '/api/me']) {
      const response = await proxy(from('www.torrentearcano.com', path))

      expect(response.headers.get('x-middleware-next'), path).toBe('1')
    }
  })

  it('los archivos de la biblioteca siguen yendo al dominio de R2', async () => {
    withPanel()
    vi.stubEnv('MEDIA_BASE_URL', 'https://media.torrentearcano.com')
    const response = await proxy(from('www.torrentearcano.com', '/api/media/file/torre.webp'))

    expect(response.status).toBe(301)
    expect(response.headers.get('location')).toBe('https://media.torrentearcano.com/torre.webp')
  })

  it('quita payload-token de la petición antes de que llegue a la app', async () => {
    withPanel()
    const response = await proxy(
      from('www.torrentearcano.com', '/una-guia', { cookie: 'a=1; payload-token=secreto; b=2' }),
    )

    expect(response.headers.get('x-middleware-next')).toBe('1')
    expect(response.headers.get('x-middleware-request-cookie')).toBe('a=1; b=2')
  })

  it('si payload-token era la única cookie, la petición llega sin cookies', async () => {
    withPanel()
    const response = await proxy(
      from('www.torrentearcano.com', '/api/me', { cookie: 'payload-token=secreto' }),
    )

    expect(response.headers.get('x-middleware-override-headers')).not.toContain('cookie')
    expect(response.headers.get('x-middleware-request-cookie')).toBeNull()
  })

  it('caduca la cookie en la respuesta cuando la petición la traía', async () => {
    withPanel()
    const response = await proxy(
      from('www.torrentearcano.com', '/', { cookie: 'payload-token=secreto' }),
    )

    const setCookie = response.headers.get('set-cookie') ?? ''
    expect(setCookie).toContain('payload-token=;')
    expect(setCookie).toMatch(/Max-Age=0/i)
    expect(setCookie).toMatch(/Path=\//i)
  })

  it('la caduca también en las redirecciones y en los 404', async () => {
    withPanel()
    for (const path of ['/admin', '/api/users/me']) {
      const response = await proxy(
        from('www.torrentearcano.com', path, { cookie: 'payload-token=secreto' }),
      )

      expect(response.headers.get('set-cookie'), path).toMatch(/payload-token=;.*Max-Age=0/i)
    }
  })

  it('sin la cookie, no toca las cookies ni manda ninguna', async () => {
    withPanel()
    const response = await proxy(from('www.torrentearcano.com', '/', { cookie: 'a=1' }))

    expect(response.headers.get('set-cookie')).toBeNull()
    expect(response.headers.get('x-middleware-override-headers')).toBeNull()
  })

  it('el host de Railway también es el sitio: no sirve el panel ni guarda su sesión', async () => {
    withPanel()
    const response = await proxy(from('ta-web.up.railway.app', '/admin'))

    expect(response.status).toBe(308)
    expect(response.headers.get('location')).toBe(`${PANEL}/admin`)
  })

  it('no añade noindex al sitio', async () => {
    withPanel()
    const response = await proxy(from('www.torrentearcano.com', '/'))

    expect(response.headers.get('x-robots-tag')).toBeNull()
  })

  it('el dominio sin www sigue yendo a www con un 301', async () => {
    withPanel()
    const response = await proxy(from('torrentearcano.com', '/la-prueba?x=1'))

    expect(response.status).toBe(301)
    expect(response.headers.get('location')).toBe(`${SITE}/la-prueba?x=1`)
  })
})

describe('proxy en el host del panel, con PANEL_URL', () => {
  const host = 'panel.torrentearcano.com'

  it('sirve /admin, la API y /vista-previa con la cookie intacta y noindex', async () => {
    withPanel()
    for (const path of [
      '/admin',
      '/api/users/me',
      '/vista-previa/una-guia',
      '/_next/static/a.js',
    ]) {
      const response = await proxy(from(host, path, { cookie: 'payload-token=secreto' }))

      expect(response.headers.get('x-middleware-next'), path).toBe('1')
      expect(response.headers.get('x-middleware-override-headers'), path).toBeNull()
      expect(response.headers.get('set-cookie'), path).toBeNull()
      expect(response.headers.get('x-robots-tag'), path).toBe('noindex, nofollow')
    }
  })

  it('lo que no es del panel va al mismo camino del sitio con un 308, también con noindex', async () => {
    withPanel()
    const response = await proxy(from(host, '/una-guia?x=1'))

    expect(response.status).toBe(308)
    expect(response.headers.get('location')).toBe(`${SITE}/una-guia?x=1`)
    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow')
  })

  it('la portada y las carpetas de public/ no son archivos: van al sitio', async () => {
    withPanel()
    for (const route of ['/', '/img', '/img/marca']) {
      const response = await proxy(from(host, route))

      expect(response.status, route).toBe(308)
      expect(response.headers.get('location'), route).toBe(`${SITE}${route}`)
    }
  })

  it('sirve los archivos de public/', async () => {
    withPanel()
    const response = await proxy(from(host, '/img/marca/logo.png'))

    expect(response.headers.get('x-middleware-next')).toBe('1')
  })

  it('robots.txt prohíbe todo', async () => {
    withPanel()
    const response = await proxy(from(host, '/robots.txt'))

    expect(response.status).toBe(200)
    expect(await response.text()).toBe('User-agent: *\nDisallow: /\n')
    expect(response.headers.get('content-type')).toContain('text/plain')
    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow')
  })

  it('no entra en el redirect del dominio sin www', async () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', SITE)
    vi.stubEnv('PANEL_URL', PANEL)
    const response = await proxy(from(host, '/admin'))

    expect(response.status).toBe(200)
    expect(response.headers.get('location')).toBeNull()
  })

  it('lee el host reenviado, como lo manda Railway', async () => {
    withPanel()
    const request = new NextRequest('http://10.0.0.5:8080/una-guia', {
      headers: { host: '10.0.0.5:8080', 'x-forwarded-host': 'Panel.TorrenteArcano.com' },
    })

    const response = await proxy(request)

    expect(response.status).toBe(308)
    expect(response.headers.get('location')).toBe(`${SITE}/una-guia`)
  })
})

describe('proxy sin PANEL_URL: todo como antes', () => {
  it('el panel y la API de cuentas siguen en el host del sitio, con su cookie', async () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', SITE)
    for (const path of [
      '/admin',
      '/vista-previa/una-guia',
      '/api/users/login',
      '/api/quest-guides',
    ]) {
      const response = await proxy(
        from('www.torrentearcano.com', path, { cookie: 'payload-token=secreto' }),
      )

      expect(response.headers.get('x-middleware-next'), path).toBe('1')
      expect(response.headers.get('x-middleware-override-headers'), path).toBeNull()
      expect(response.headers.get('set-cookie'), path).toBeNull()
      expect(response.headers.get('x-robots-tag'), path).toBeNull()
    }
  })

  it('un host «panel» no cambia nada sin la variable', async () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', SITE)
    const response = await proxy(from('panel.torrentearcano.com', '/una-guia'))

    expect(response.headers.get('location')).toBeNull()
    expect(response.headers.get('x-robots-tag')).toBeNull()
  })

  it('con PANEL_URL igual al origen del sitio tampoco hay panel aparte', async () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', SITE)
    vi.stubEnv('PANEL_URL', SITE)
    const response = await proxy(from('www.torrentearcano.com', '/admin'))

    expect(response.headers.get('x-middleware-next')).toBe('1')
  })
})
