import { readdirSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { checklistStepUrl, checklistTotalsUrl } from '@/lib/checklists/step-url'
import {
  PANEL_COOKIE,
  panelAuth,
  panelOrigin,
  panelPreviewOrigin,
  panelRobotsTxt,
  routeByHost,
  stripPanelCookie,
} from '@/lib/site/panel-host'

const SITE = 'https://www.torrentearcano.com'
const PANEL = 'https://panel.torrentearcano.com'
const env = { PANEL_URL: PANEL, NEXT_PUBLIC_SITE_URL: SITE }

describe('panelOrigin', () => {
  it('sin PANEL_URL no hay panel aparte', () => {
    expect(panelOrigin({ NEXT_PUBLIC_SITE_URL: SITE })).toBeNull()
    expect(panelOrigin({ PANEL_URL: '  ', NEXT_PUBLIC_SITE_URL: SITE })).toBeNull()
  })

  it('es el origen de PANEL_URL, sin barra ni ruta', () => {
    expect(panelOrigin({ ...env, PANEL_URL: `${PANEL}/admin/` })).toBe(PANEL)
  })

  it('si es el mismo origen que el del sitio, no hay panel aparte', () => {
    expect(panelOrigin({ PANEL_URL: SITE, NEXT_PUBLIC_SITE_URL: SITE })).toBeNull()
  })

  it('un valor que no es una URL http(s) falla en voz alta, no apaga la defensa', () => {
    expect(() => panelOrigin({ ...env, PANEL_URL: 'panel.torrentearcano.com' })).toThrow(
      /PANEL_URL/,
    )
    expect(() => panelOrigin({ ...env, PANEL_URL: 'ftp://panel.torrentearcano.com' })).toThrow(
      /PANEL_URL/,
    )
  })
})

const base = { panelOrigin: PANEL, siteOrigin: SITE, isStaticFile: () => false, viaEdge: true }
const route = (host: string, pathname: string, search = '') =>
  routeByHost({ ...base, host, pathname, search })

describe('routeByHost', () => {
  it('sin panel aparte no decide nada', () => {
    expect(
      routeByHost({
        ...base,
        panelOrigin: null,
        host: 'www.torrentearcano.com',
        pathname: '/admin',
        search: '',
      }),
    ).toEqual({ surface: 'off' })
  })

  describe('en el host del sitio', () => {
    it('el secreto de Cloudflare no cambia nada en el host del sitio', () => {
      expect(
        routeByHost({
          ...base,
          viaEdge: false,
          host: 'www.torrentearcano.com',
          pathname: '/guia',
          search: '',
        }),
      ).toEqual({ surface: 'site' })
    })

    it('tampoco sirve GraphQL: su mutación de login abriría otra puerta al panel', () => {
      for (const path of ['/api/graphql', '/api/GraphQL', '/api/graphql-playground']) {
        expect(route('www.torrentearcano.com', path).response, path).toEqual({ kind: 'notFound' })
      }
      expect(route('panel.torrentearcano.com', '/api/graphql')).toEqual({ surface: 'panel' })
    })

    it('reconoce /admin y /api/users con mayúsculas, barra final, «//» o escapes', () => {
      for (const path of ['/ADMIN', '/admin/', '//admin', '/%61dmin']) {
        expect(route('www.torrentearcano.com', path).response?.kind, path).toBe('redirect')
      }
      for (const path of [
        '/api/Users/login',
        '/api/users/me',
        '//api/users/login',
        '/api/%75sers/me',
      ]) {
        expect(route('www.torrentearcano.com', path).response, path).toEqual({ kind: 'notFound' })
      }
    })

    it('manda /admin y /vista-previa al panel con un 308, con su ruta y su query', () => {
      expect(route('www.torrentearcano.com', '/admin', '?a=1')).toEqual({
        surface: 'site',
        response: { kind: 'redirect', to: `${PANEL}/admin?a=1` },
      })
      expect(route('www.torrentearcano.com', '/admin/collections/users').response).toEqual({
        kind: 'redirect',
        to: `${PANEL}/admin/collections/users`,
      })
      expect(route('www.torrentearcano.com', '/vista-previa', '?slug=x').response).toEqual({
        kind: 'redirect',
        to: `${PANEL}/vista-previa?slug=x`,
      })
      expect(route('www.torrentearcano.com', '/vista-previa/x').response?.kind).toBe('redirect')
    })

    it('responde 404 a las rutas de acceso de Payload', () => {
      for (const path of [
        '/api/users',
        '/api/users/login',
        '/api/users/logout',
        '/api/users/me',
        '/api/users/refresh-token',
        '/api/users/forgot-password',
        '/api/users/reset-password/abc',
        '/api/users/unlock',
        '/api/users/first-register',
        '/api/users/init',
      ]) {
        expect(route('www.torrentearcano.com', path).response, path).toEqual({ kind: 'notFound' })
      }
    })

    it('no se deja engañar por mayúsculas, %-escapes ni barras repetidas', () => {
      for (const path of ['/API/Users/login', '/api/%75sers/login', '/api//users/login']) {
        expect(route('www.torrentearcano.com', path).response, path).toEqual({ kind: 'notFound' })
      }
      expect(route('www.torrentearcano.com', '/%61dmin').response?.kind).toBe('redirect')
      expect(route('www.torrentearcano.com', '//admin').response?.kind).toBe('redirect')
    })

    it('deja pasar el resto: páginas, la API de la web y rutas parecidas', () => {
      for (const path of [
        '/',
        '/una-guia',
        '/api/me',
        '/api/health',
        '/administrar',
        '/vista-previar',
      ]) {
        expect(route('www.torrentearcano.com', path), path).toEqual({ surface: 'site' })
      }
    })

    it('la API REST de Payload no existe en el sitio: colecciones, globals y lo que solo usa el panel', () => {
      for (const path of [
        '/api',
        '/api/quest-guides',
        '/api/quest-guides/12',
        '/api/checklists',
        '/api/checklists/12',
        '/api/checklists/una/details',
        '/api/media',
        '/api/media/12',
        '/api/globals/navigation',
        '/api/payload-preferences',
        '/api/usersx',
        '/api/subareas/12/zone-background',
        '/api/panel-search',
        '/api/dofusdb-items/search',
        '/api/game-data/refresh',
        '/api/searchx',
        '/api/mex',
      ]) {
        expect(route('www.torrentearcano.com', path).response, path).toEqual({ kind: 'notFound' })
      }
    })

    it('tampoco con mayúsculas, %-escapes ni barras repetidas', () => {
      for (const path of ['/API/Quest-Guides', '/api/%71uest-guides', '/api//quest-guides']) {
        expect(route('www.torrentearcano.com', path).response, path).toEqual({ kind: 'notFound' })
      }
    })

    it('sirve la API que llaman las páginas y los monitores', () => {
      for (const path of [
        '/api/health',
        '/api/ready',
        '/api/search/guides',
        // La URL que arma la isla de la checklist: si cambia, la lista del proxy cambia con ella.
        checklistStepUrl({ slug: 'nebuloso', stepId: 'a1', stamp: 'x' }).split('?')[0]!,
        checklistTotalsUrl({ slug: 'nebuloso', stamp: 'x' }).split('?')[0]!,
        '/api/checklists/poster-progress',
        '/api/media/file/torre.webp',
        '/api/auth/get-session',
        '/api/auth/callback/google',
        '/api/me',
        '/api/progress',
        '/api/progress/import-offer',
        '/api/progress/imports/3/undo',
        '/api/comentarios/5/reporte',
        '/api/correo/webhook',
        '/api/cuenta/exportar',
        '/api/directo',
        '/api/grupos/invitacion/abc',
      ]) {
        expect(route('www.torrentearcano.com', path), path).toEqual({ surface: 'site' })
      }
    })

    it('sirve cada ruta de la web (src/app/(frontend)/api): una nueva no queda en 404 sin querer', () => {
      const root = join(process.cwd(), 'src/app/(frontend)/api')
      const segments = readdirSync(root, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
      expect(segments.length).toBeGreaterThan(0)
      for (const segment of segments) {
        const path = `/api/${segment}`
        expect(route('www.torrentearcano.com', path), path).toEqual({ surface: 'site' })
        expect(route('www.torrentearcano.com', `${path}/x`), path).toEqual({ surface: 'site' })
      }
    })

    it('un host desconocido (Railway, localhost) cuenta como el sitio, nunca como el panel', () => {
      expect(route('ta-web-production.up.railway.app', '/admin').response?.kind).toBe('redirect')
      expect(route('', '/api/users/login').response).toEqual({ kind: 'notFound' })
    })
  })

  describe('en el host del panel', () => {
    const host = 'panel.torrentearcano.com'

    it('sin el secreto de Cloudflare (x-ta-edge) no sirve nada: es una petición directa a Railway', () => {
      // Railway enruta por la cabecera Host: con «Host: panel…» en *.up.railway.app, la
      // petición se salta Cloudflare Access.
      for (const path of ['/admin', '/api/users/login', '/vista-previa/x', '/robots.txt', '/']) {
        expect(
          routeByHost({ ...base, viaEdge: false, host, pathname: path, search: '' }),
          path,
        ).toEqual({
          surface: 'panel',
          response: { kind: 'notFound' },
        })
      }
    })

    it('un camino con «\\» o «//» nunca lleva a otro host', () => {
      expect(route(host, '/\\evil.example').response).toEqual({
        kind: 'redirect',
        to: `${SITE}/evil.example`,
      })
      expect(route(host, '//evil.example').response).toEqual({
        kind: 'redirect',
        to: `${SITE}/evil.example`,
      })
    })

    it('sirve /admin, /api, /vista-previa y /_next', () => {
      for (const path of [
        '/admin',
        '/admin/collections/pages',
        '/api/users/login',
        '/api/media/file/x.png',
        '/vista-previa',
        '/vista-previa/una-guia',
        '/_next/static/chunks/a.js',
      ]) {
        expect(route(host, path), path).toEqual({ surface: 'panel' })
      }
    })

    it('sirve los archivos estáticos', () => {
      const staticRoute = routeByHost({
        ...base,
        host,
        pathname: '/img/marca/logo.png',
        search: '',
        isStaticFile: (path) => path === '/img/marca/logo.png',
      })
      expect(staticRoute).toEqual({ surface: 'panel' })
      expect(route(host, '/icon1.png')).toEqual({ surface: 'panel' })
      expect(route(host, '/apple-icon.png')).toEqual({ surface: 'panel' })
    })

    it('manda lo demás al mismo camino del sitio con un 308', () => {
      expect(route(host, '/una-guia', '?x=1')).toEqual({
        surface: 'panel',
        response: { kind: 'redirect', to: `${SITE}/una-guia?x=1` },
      })
      expect(route(host, '/').response).toEqual({ kind: 'redirect', to: `${SITE}/` })
      expect(route(host, '/administrar').response?.kind).toBe('redirect')
      expect(route(host, '/cuenta').response?.kind).toBe('redirect')
    })

    it('una ruta con // o \\ al principio nunca sale del sitio', () => {
      for (const path of ['//evil.com/x', '/\\evil.com/x']) {
        const response = route(host, path).response
        expect(response?.kind).toBe('redirect')
        if (response?.kind === 'redirect')
          expect(new URL(response.to).host).toBe('www.torrentearcano.com')
      }
    })

    it('responde robots.txt él mismo: todo prohibido', () => {
      expect(route(host, '/robots.txt')).toEqual({ surface: 'panel', response: { kind: 'robots' } })
      expect(panelRobotsTxt()).toBe('User-agent: *\nDisallow: /\n')
    })
  })
})

describe('stripPanelCookie', () => {
  it('quita payload-token y deja las demás cookies', () => {
    expect(stripPanelCookie(`a=1; ${PANEL_COOKIE}=abc; b=2`)).toBe('a=1; b=2')
  })

  it('sin la cookie, devuelve null: nada que cambiar', () => {
    expect(stripPanelCookie('a=1; b=2')).toBeNull()
    expect(stripPanelCookie(null)).toBeNull()
    expect(stripPanelCookie('xpayload-token=1')).toBeNull()
  })

  it('si era la única, la cabecera queda vacía', () => {
    expect(stripPanelCookie(`${PANEL_COOKIE}=abc`)).toBe('')
  })
})

describe('panelAuth', () => {
  it('con PANEL_URL: serverURL y csrf del panel, cookie segura en https y sin dominio', () => {
    const auth = panelAuth(env)
    expect(auth.serverURL).toBe(PANEL)
    expect(auth.csrf).toEqual([PANEL])
    expect(auth.cookies).toEqual({ secure: true, sameSite: 'Lax' })
    expect(auth.cookies).not.toHaveProperty('domain')
  })

  it('con el panel en http (local) la cookie no es segura', () => {
    const auth = panelAuth({
      PANEL_URL: 'http://panel.localhost:3000',
      NEXT_PUBLIC_SITE_URL: 'http://localhost:3000',
    })
    expect(auth.cookies.secure).toBe(false)
  })

  it('sin PANEL_URL todo sigue como hoy: sin serverURL ni csrf, cookie segura solo si el sitio es https', () => {
    expect(panelAuth({ NEXT_PUBLIC_SITE_URL: 'http://localhost:3000' })).toEqual({
      serverURL: undefined,
      csrf: [],
      cookies: { secure: false, sameSite: 'Lax' },
    })
    expect(panelAuth({}).cookies.secure).toBe(false)
    expect(panelAuth({ NEXT_PUBLIC_SITE_URL: SITE }).cookies.secure).toBe(true)
  })
})

describe('panelPreviewOrigin', () => {
  it('con panel aparte, la vista previa va al panel (necesita su cookie)', () => {
    expect(panelPreviewOrigin(env, 'http://10.0.0.5:8080')).toBe(PANEL)
  })

  it('sin panel aparte, como siempre: el origen del sitio, o el de la petición', () => {
    expect(panelPreviewOrigin({ NEXT_PUBLIC_SITE_URL: `${SITE}/` }, 'http://x')).toBe(SITE)
    expect(panelPreviewOrigin({}, 'http://localhost:3000')).toBe('http://localhost:3000')
  })
})
