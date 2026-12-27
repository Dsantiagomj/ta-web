import { describe, expect, it } from 'vitest'

import { CSP_HEADER, carriesCsp, contentSecurityPolicy } from '@/lib/site/csp'

// La Content-Security-Policy, que bloquea (SEC-2b). Una sola función pura construye la
// política desde el entorno de ejecución: se lee en cada petición (src/proxy.ts), no al compilar.

// DSN de ejemplo con el formato real; no apunta a ningún proyecto.
const DSN = 'https://clave@o0.ingest.us.sentry.io/4510'
const UMAMI = {
  UMAMI_HOST: 'https://umami.torrentearcano.com',
  UMAMI_WEBSITE_ID: '0a1b2c3d-0000-4000-8000-0123456789ab',
}
const PRODUCTION = {
  RAILWAY_ENVIRONMENT_NAME: 'production',
  SENTRY_DSN: DSN,
  GIT_COMMIT_SHA: 'abc1234',
  MEDIA_BASE_URL: 'https://media.torrentearcano.com',
  ...UMAMI,
}

/** La política como un mapa directiva → valor, para fijar cada una por separado. */
function directives(policy: string): Map<string, string> {
  return new Map(
    policy.split('; ').map((part) => {
      const [name = '', ...value] = part.split(' ')
      return [name, value.join(' ')]
    }),
  )
}

describe('la cabecera', () => {
  it('bloquea: el navegador no carga lo que la política no abre, y lo avisa', () => {
    expect(CSP_HEADER).toBe('Content-Security-Policy')
  })
})

describe('contentSecurityPolicy en producción', () => {
  const policy = contentSecurityPolicy(PRODUCTION)
  const map = directives(policy)

  it('la política completa', () => {
    expect(policy).toBe(
      [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline'",
        "style-src 'self' 'unsafe-inline' https://www.gstatic.com",
        "img-src 'self' https://media.torrentearcano.com https://api.dofusdu.de https://lh3.googleusercontent.com https://cdn.discordapp.com https://translate.google.com https://www.gstatic.com data: blob:",
        "font-src 'self'",
        "connect-src 'self' https://media.torrentearcano.com https://umami.torrentearcano.com",
        "frame-src 'self' https://www.youtube-nocookie.com https://challenges.cloudflare.com",
        "frame-ancestors 'self'",
        "form-action 'self' https://accounts.google.com https://discord.com",
        "base-uri 'self'",
        "object-src 'none'",
        'report-uri https://o0.ingest.us.sentry.io/api/4510/security/?sentry_key=clave&sentry_environment=production&sentry_release=abc1234',
      ].join('; '),
    )
  })

  it('los scripts: propios y en línea, sin hashes ni nonces ni eval (L8, L17)', () => {
    // Next emite scripts en línea distintos en cada página y en cada build: con un hash, el
    // navegador ignora 'unsafe-inline' y avisaría de todas las páginas; los nonces obligarían
    // a renderizar cada petición y romperían las páginas guardadas (S11).
    expect(map.get('script-src')).toBe("'self' 'unsafe-inline'")
    expect(policy).not.toMatch(/'sha(256|384|512)-|'nonce-|'strict-dynamic'|'unsafe-eval'/)
  })

  // Turnstile (UX-3): el script solo lo cargan las pantallas de /entrar; el resto de páginas
  // no abre ese origen en script-src (frame-src ya lo tiene para el desafío incrustado).
  it('el script de Turnstile solo está en script-src de /entrar y sus pantallas', () => {
    const turnstile = "'self' 'unsafe-inline' https://challenges.cloudflare.com"
    for (const path of ['/entrar', '/entrar/registro', '/entrar/revisa-tu-correo']) {
      const entrar = directives(contentSecurityPolicy(PRODUCTION, path))
      expect(entrar.get('script-src'), path).toBe(turnstile)
      expect(entrar.get('frame-src'), path).toContain('https://challenges.cloudflare.com')
    }
    for (const path of ['', '/', '/cuenta', '/entrarse', '/entrar-no', '/guias-dofus']) {
      const other = directives(contentSecurityPolicy(PRODUCTION, path))
      expect(other.get('script-src'), path).toBe("'self' 'unsafe-inline'")
    }
  })

  it('todo lo demás cae en lo propio, y no hay plugins', () => {
    expect(map.get('default-src')).toBe("'self'")
    expect(map.get('object-src')).toBe("'none'")
    expect(map.get('base-uri')).toBe("'self'")
  })

  // El buscador de objetos del panel enseña el icono de dofusdude de lo que aún no está en Media.
  it('las imágenes: propias, los medios, los iconos de dofusdude, data: y blob: (subidas del panel)', () => {
    expect(map.get('img-src')).toBe(
      "'self' https://media.torrentearcano.com https://api.dofusdu.de https://lh3.googleusercontent.com https://cdn.discordapp.com https://translate.google.com https://www.gstatic.com data: blob:",
    )
  })

  it('las fuentes salen de la propia web (next/font/local)', () => {
    expect(map.get('font-src')).toBe("'self'")
  })

  it('solo se enmarca YouTube sin cookies, Turnstile y la propia web (vista previa del panel)', () => {
    expect(map.get('frame-src')).toBe(
      "'self' https://www.youtube-nocookie.com https://challenges.cloudflare.com",
    )
    expect(map.get('frame-ancestors')).toBe("'self'")
  })

  it('los formularios: la propia web y los proveedores de inicio de sesión', () => {
    expect(map.get('form-action')).toBe("'self' https://accounts.google.com https://discord.com")
  })

  it('no lleva upgrade-insecure-requests: HSTS ya fuerza https y cada origen abierto lo es', () => {
    expect(policy).not.toContain('upgrade-insecure-requests')
  })
})

describe('contentSecurityPolicy según el entorno', () => {
  it('un DSN con ; o , en la ruta no deja report-uri a medias ni añade directivas', () => {
    for (const dsn of [
      'https://clave@o0.ingest.sentry.io/a;sandbox/4510',
      'https://clave@o0.ingest.sentry.io/a,b/4510',
    ]) {
      const policy = contentSecurityPolicy({ ...PRODUCTION, SENTRY_DSN: dsn })
      expect(directives(policy).has('report-uri'), dsn).toBe(false)
      expect(policy, dsn).not.toMatch(/sandbox/)
    }
  })

  it('una variable mal escrita no añade directivas: un ; o una , en el host la deja fuera', () => {
    const clean = [...directives(contentSecurityPolicy(PRODUCTION)).keys()]
    for (const env of [
      { MEDIA_BASE_URL: 'https://a.com;sandbox' },
      { MEDIA_BASE_URL: 'https://a.com,b.com' },
      { UMAMI_HOST: 'https://u;sandbox.com' },
      { SENTRY_DSN: 'https://clave@o0.ingest.sentry.io;sandbox/4510' },
    ]) {
      const policy = contentSecurityPolicy({ ...PRODUCTION, ...env })
      expect([...directives(policy).keys()], JSON.stringify(env)).toEqual(
        clean.filter((name) => !('SENTRY_DSN' in env && name === 'report-uri')),
      )
      expect(policy, JSON.stringify(env)).not.toMatch(/sandbox|b\.com/)
    }
  })

  it('sin Umami, connect-src es lo propio y los medios', () => {
    const policy = contentSecurityPolicy({ ...PRODUCTION, UMAMI_HOST: '', UMAMI_WEBSITE_ID: '' })
    expect(directives(policy).get('connect-src')).toBe("'self' https://media.torrentearcano.com")
  })

  it('con Umami a medias o inválido tampoco lo permite', () => {
    for (const env of [
      { UMAMI_HOST: UMAMI.UMAMI_HOST },
      { UMAMI_WEBSITE_ID: UMAMI.UMAMI_WEBSITE_ID },
      { ...UMAMI, UMAMI_HOST: 'no es una url' },
      { ...UMAMI, UMAMI_WEBSITE_ID: 'texto libre' },
      { ...UMAMI, UMAMI_HOST: 'ftp://umami.example' },
    ]) {
      expect(directives(contentSecurityPolicy(env)).get('connect-src'), JSON.stringify(env)).toBe(
        "'self'",
      )
    }
  })

  it('de Umami solo entra el origen, nunca la ruta', () => {
    const policy = contentSecurityPolicy({
      ...UMAMI,
      UMAMI_HOST: 'https://panel.example.com/umami/',
    })
    expect(directives(policy).get('connect-src')).toBe("'self' https://panel.example.com")
  })

  it('un Umami en un puerto lo lleva en el origen', () => {
    const policy = contentSecurityPolicy({ ...UMAMI, UMAMI_HOST: 'http://127.0.0.1:3300' })
    expect(directives(policy).get('connect-src')).toBe("'self' http://127.0.0.1:3300")
  })

  it('en el entorno dev no hay Umami (nunca se activa) pero sí informe de Sentry', () => {
    const policy = contentSecurityPolicy({ ...PRODUCTION, RAILWAY_ENVIRONMENT_NAME: 'dev' })
    const map = directives(policy)
    expect(map.get('connect-src')).toBe("'self' https://media.torrentearcano.com")
    expect(map.get('report-uri')).toBe(
      'https://o0.ingest.us.sentry.io/api/4510/security/?sentry_key=clave&sentry_environment=dev&sentry_release=abc1234',
    )
  })

  it('sin SENTRY_DSN no hay directiva de informes', () => {
    const policy = contentSecurityPolicy({ ...PRODUCTION, SENTRY_DSN: undefined })
    expect(policy).not.toContain('report-uri')
    expect(policy).not.toContain('report-to')
  })

  it('las mismas condiciones que Sentry: sin entorno desplegado (local, CI) no hay informes', () => {
    expect(contentSecurityPolicy({ SENTRY_DSN: DSN })).not.toContain('report-uri')
    expect(contentSecurityPolicy({ SENTRY_DSN: DSN, APP_ENV: 'development' })).not.toContain(
      'report-uri',
    )
    expect(
      contentSecurityPolicy({ SENTRY_DSN: DSN, RAILWAY_ENVIRONMENT_NAME: 'staging' }),
    ).not.toContain('report-uri')
  })

  it('un DSN que no se entiende no deja un informe a medias', () => {
    for (const dsn of [
      'no es un dsn',
      'https://o0.ingest.us.sentry.io/4510',
      'https://clave@o0.ingest.us.sentry.io/',
      'https://clave@o0.ingest.us.sentry.io/proyecto',
      'ftp://clave@o0.ingest.us.sentry.io/4510',
    ]) {
      const policy = contentSecurityPolicy({ ...PRODUCTION, SENTRY_DSN: dsn })
      expect(policy, dsn).not.toContain('report-uri')
    }
  })

  it('sin versión desplegada, el informe va sin release', () => {
    const policy = contentSecurityPolicy({ ...PRODUCTION, GIT_COMMIT_SHA: undefined })
    expect(directives(policy).get('report-uri')).toBe(
      'https://o0.ingest.us.sentry.io/api/4510/security/?sentry_key=clave&sentry_environment=production',
    )
  })

  it('un Sentry con ruta antes del proyecto (autoalojado) la conserva', () => {
    const policy = contentSecurityPolicy({
      ...PRODUCTION,
      SENTRY_DSN: 'https://clave@sentry.example.com/prefijo/7',
    })
    expect(directives(policy).get('report-uri')).toMatch(
      /^https:\/\/sentry\.example\.com\/prefijo\/api\/7\/security\/\?sentry_key=clave&/,
    )
  })

  it('el release se codifica: nunca puede cortar la directiva', () => {
    const policy = contentSecurityPolicy({ ...PRODUCTION, GIT_COMMIT_SHA: 'a b;c' })
    expect(directives(policy).get('report-uri')).toContain('sentry_release=a+b%3Bc')
  })

  it('las imágenes: las fotos de perfil de Google y de Discord (entrar con ellos)', () => {
    const img = (directives(contentSecurityPolicy(PRODUCTION)).get('img-src') ?? '').split(' ')
    expect(img).toContain('https://lh3.googleusercontent.com')
    expect(img).toContain('https://cdn.discordapp.com')
  })

  // Sentry TA-WEB-T, W y X: el traductor de Chrome trae sus estilos y sus iconos a la página
  // de quien la traduce (visitantes que no leen español).
  it('el traductor de Google: sus imágenes y sus estilos, y nada más', () => {
    const map = directives(contentSecurityPolicy(PRODUCTION))
    const img = (map.get('img-src') ?? '').split(' ')
    expect(img).toContain('https://translate.google.com')
    expect(img).toContain('https://www.gstatic.com')
    expect(map.get('style-src')).toBe("'self' 'unsafe-inline' https://www.gstatic.com")
    for (const name of ['script-src', 'connect-src', 'frame-src', 'font-src']) {
      expect(map.get(name), name).not.toMatch(/gstatic|translate\.google/)
    }
  })

  it('las imágenes: el dominio de MEDIA_BASE_URL, solo el origen', () => {
    const withPath = contentSecurityPolicy({
      ...PRODUCTION,
      MEDIA_BASE_URL: 'https://cdn.example.com/media/',
    })
    expect(directives(withPath).get('img-src')).toBe(
      "'self' https://cdn.example.com https://api.dofusdu.de https://lh3.googleusercontent.com https://cdn.discordapp.com https://translate.google.com https://www.gstatic.com data: blob:",
    )
  })

  it('el panel lee archivos de medios con fetch: connect-src lleva el dominio de MEDIA_BASE_URL, solo el origen', () => {
    const withPath = contentSecurityPolicy({
      ...PRODUCTION,
      MEDIA_BASE_URL: 'https://cdn.example.com/media/',
    })
    expect(directives(withPath).get('connect-src')).toBe(
      "'self' https://cdn.example.com https://umami.torrentearcano.com",
    )
  })

  it('sin MEDIA_BASE_URL válido, connect-src no lleva dominio de medios', () => {
    for (const MEDIA_BASE_URL of [undefined, '', 'no es una url', 'ftp://x.example']) {
      expect(
        directives(contentSecurityPolicy({ ...PRODUCTION, MEDIA_BASE_URL })).get('connect-src'),
        String(MEDIA_BASE_URL),
      ).toBe("'self' https://umami.torrentearcano.com")
    }
  })

  it('sin MEDIA_BASE_URL (local, CI) las imágenes son las de la propia web y dofusdude', () => {
    for (const MEDIA_BASE_URL of [undefined, '', '  ', 'no es una url', 'ftp://x.example']) {
      expect(
        directives(contentSecurityPolicy({ ...PRODUCTION, MEDIA_BASE_URL })).get('img-src'),
        String(MEDIA_BASE_URL),
      ).toBe(
        "'self' https://api.dofusdu.de https://lh3.googleusercontent.com https://cdn.discordapp.com https://translate.google.com https://www.gstatic.com data: blob:",
      )
    }
  })

  it('en desarrollo (next dev) añade lo que Next necesita: eval y el websocket de recarga', () => {
    const map = directives(contentSecurityPolicy({ ...PRODUCTION, NODE_ENV: 'development' }))
    expect(map.get('script-src')).toBe("'self' 'unsafe-inline' 'unsafe-eval'")
    expect(map.get('connect-src')).toBe(
      "'self' https://media.torrentearcano.com https://umami.torrentearcano.com ws: wss:",
    )
  })

  it('en producción y en las pruebas no hay eval ni websockets', () => {
    for (const NODE_ENV of ['production', 'test', undefined]) {
      const policy = contentSecurityPolicy({ ...PRODUCTION, NODE_ENV })
      expect(policy, String(NODE_ENV)).not.toContain('unsafe-eval')
      expect(policy, String(NODE_ENV)).not.toMatch(/\bwss?:/)
    }
  })

  it('el entorno vacío da una política válida y estricta', () => {
    const map = directives(contentSecurityPolicy({}))
    expect(map.get('default-src')).toBe("'self'")
    expect(map.get('connect-src')).toBe("'self'")
    expect(map.has('report-uri')).toBe(false)
  })

  it('ninguna directiva se repite y ninguna queda vacía', () => {
    for (const env of [{}, PRODUCTION, { ...PRODUCTION, NODE_ENV: 'development' }]) {
      const parts = contentSecurityPolicy(env).split('; ')
      const names = parts.map((part) => part.split(' ')[0])
      expect(new Set(names).size).toBe(names.length)
      for (const part of parts) expect(part.split(' ').length, part).toBeGreaterThan(1)
    }
  })
})

describe('carriesCsp: qué respuestas la llevan', () => {
  it('los documentos: páginas, el panel y la vista previa', () => {
    for (const path of [
      '/',
      '/seis-pies-bajo-tierra',
      '/buscar',
      '/checklists',
      '/admin',
      '/admin/collections/quest-guides/3',
      '/vista-previa/el-cazador-cazado',
      '/no-existe',
    ]) {
      expect(carriesCsp(path), path).toBe(true)
    }
  })

  it('no los chunks de /_next (cada cabecera sumaría bytes al presupuesto de JS)', () => {
    for (const path of [
      '/_next/static/chunks/main-abc.js',
      '/_next/static/css/x.css',
      '/_next/image',
    ]) {
      expect(carriesCsp(path), path).toBe(false)
    }
  })

  it('ni la API ni los archivos ni las imágenes generadas', () => {
    for (const path of [
      '/api/health',
      '/api/search/guides',
      '/img/marca/logo.png',
      '/robots.txt',
      '/sitemap.xml',
      '/icon2.svg',
      '/og',
      '/seis-pies-bajo-tierra/og',
    ]) {
      expect(carriesCsp(path), path).toBe(false)
    }
  })

  it('un punto en medio de la ruta no la saca: solo cuenta el último tramo', () => {
    expect(carriesCsp('/guia.v2/paso')).toBe(true)
  })
})

describe('contentSecurityPolicy con anuncios (ADS_ENABLED=1)', () => {
  const ADS = { ...PRODUCTION, ADS_ENABLED: '1' }
  const closed = directives(contentSecurityPolicy(PRODUCTION, '/seis-pies-bajo-tierra'))

  it('en la web pública abre https: en scripts, estilos, imágenes, fuentes, conexiones y marcos, y nada más', () => {
    const open = directives(contentSecurityPolicy(ADS, '/seis-pies-bajo-tierra'))
    for (const name of [
      'script-src',
      'style-src',
      'img-src',
      'font-src',
      'connect-src',
      'frame-src',
    ]) {
      expect(open.get(name)).toBe(`${closed.get(name)} https:`)
    }
    for (const name of ['default-src', 'frame-ancestors', 'form-action']) {
      expect(open.get(name)).toBe(closed.get(name))
    }
    expect(open.get('object-src')).toBe("'none'")
    expect(open.get('base-uri')).toBe("'self'")
  })

  it('la política completa de una página con anuncios, sin report-uri', () => {
    expect(contentSecurityPolicy(ADS, '/seis-pies-bajo-tierra')).toBe(
      [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline' https:",
        "style-src 'self' 'unsafe-inline' https://www.gstatic.com https:",
        "img-src 'self' https://media.torrentearcano.com https://api.dofusdu.de https://lh3.googleusercontent.com https://cdn.discordapp.com https://translate.google.com https://www.gstatic.com data: blob: https:",
        "font-src 'self' https:",
        "connect-src 'self' https://media.torrentearcano.com https://umami.torrentearcano.com https:",
        "frame-src 'self' https://www.youtube-nocookie.com https://challenges.cloudflare.com https:",
        "frame-ancestors 'self'",
        "form-action 'self' https://accounts.google.com https://discord.com",
        "base-uri 'self'",
        "object-src 'none'",
      ].join('; '),
    )
  })

  // Sentry solo decide adónde se avisa, nunca qué se bloquea.
  it.each(['/', '/buscar', '/seis-pies-bajo-tierra'])(
    'con anuncios (%s) la política es la misma con Sentry y sin él',
    (path) => {
      expect(contentSecurityPolicy(ADS, path)).toBe(
        contentSecurityPolicy({ ...ADS, SENTRY_DSN: undefined }, path),
      )
    },
  )

  it.each(['/entrar', '/cuenta', '/admin', '/vista-previa/el-cazador-cazado'])(
    'donde no hay anuncios (%s) las infracciones siguen llegando a Sentry',
    (path) => {
      expect(directives(contentSecurityPolicy(ADS, path)).get('report-uri')).toMatch(
        /^https:\/\/o0\.ingest\.us\.sentry\.io\/api\/4510\/security\//,
      )
    },
  )

  it('nunca abre http:', () => {
    expect(contentSecurityPolicy(ADS, '/')).not.toMatch(/\bhttp:/)
  })

  it.each(['/entrar', '/entrar/recuperar', '/cuenta', '/cuenta/privacidad'])(
    'las pantallas de la cuenta (%s) siguen cerradas: contraseñas y sesión sin terceros',
    (path) => {
      expect(contentSecurityPolicy(ADS, path)).toBe(contentSecurityPolicy(PRODUCTION, path))
    },
  )

  it.each(['/vista-previa', '/vista-previa/el-cazador-cazado'])(
    'la vista previa (%s), un borrador con la sesión del panel, sigue cerrada a terceros',
    (path) => {
      expect(contentSecurityPolicy(ADS, path)).toBe(contentSecurityPolicy(PRODUCTION, path))
    },
  )

  it.each(['/admin', '/admin/collections/guide-pages'])(
    'el panel (%s) sigue cerrado a terceros',
    (path) => {
      expect(contentSecurityPolicy(ADS, path)).toBe(contentSecurityPolicy(PRODUCTION, path))
    },
  )

  it.each([
    '/%61dmin',
    '/%61dmin/collections/x',
    '/Admin',
    '//admin',
    '/admin%2Fx',
    '/ADMIN/',
    '/%2561dmin',
    '/%E0%A4%A',
  ])('una ruta del panel escrita de otra forma (%s) tampoco se abre', (path) => {
    expect(contentSecurityPolicy(ADS, path)).toBe(contentSecurityPolicy(PRODUCTION, path))
  })

  it('en el entorno dev no se abre aunque ADS_ENABLED=1', () => {
    const dev = { ...ADS, RAILWAY_ENVIRONMENT_NAME: 'dev' }
    expect(contentSecurityPolicy(dev, '/')).not.toContain('https:;')
    expect(directives(contentSecurityPolicy(dev, '/')).get('script-src')).toBe(
      "'self' 'unsafe-inline'",
    )
  })

  it('sin ADS_ENABLED la política es la de siempre', () => {
    expect(contentSecurityPolicy({ ...PRODUCTION, ADS_ENABLED: '' }, '/')).toBe(
      contentSecurityPolicy(PRODUCTION, '/'),
    )
  })
})
