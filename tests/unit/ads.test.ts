import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { adsEnabled, adsScript, servesAds } from '@/lib/ads/ads'
import {
  ADSENSE_SCRIPT,
  type AdNetwork,
  FLOWER_ADS_SCRIPT,
  liveNetworks,
  resolveAds,
} from '@/lib/ads/networks'
import { SHARED_ME_KEY } from '@/lib/site/shared-me'

describe('adsEnabled', () => {
  it('encendido con ADS_ENABLED=1', () => {
    expect(adsEnabled({ ADS_ENABLED: '1' })).toBe(true)
    expect(adsEnabled({ ADS_ENABLED: ' 1 ' })).toBe(true)
  })

  it.each([
    ['sin la variable', {}],
    ['vacía', { ADS_ENABLED: '' }],
    ['con otro valor', { ADS_ENABLED: 'true' }],
  ])('apagado %s', (_, env) => {
    expect(adsEnabled(env)).toBe(false)
  })

  it.each([
    ['APP_ENV=dev', { APP_ENV: 'dev' }],
    ['el entorno dev de Railway', { RAILWAY_ENVIRONMENT_NAME: 'dev' }],
  ])('apagado en dev (%s) aunque ADS_ENABLED=1', (_, env) => {
    expect(adsEnabled({ ADS_ENABLED: '1', ...env })).toBe(false)
  })
})

describe('servesAds', () => {
  it.each(['/', '/seis-pies-bajo-tierra', '/guias-dofus', '/entrarte', '/administrar'])(
    '%s sí',
    (path) => expect(servesAds(path)).toBe(true),
  )

  it.each(['/admin', '/admin/', '/admin/collections/guide-pages'])('%s (el panel) no', (path) =>
    expect(servesAds(path)).toBe(false),
  )

  it.each(['/entrar', '/entrar/recuperar', '/cuenta', '/cuenta/privacidad', '/Cuenta'])(
    '%s no: las pantallas de la cuenta, con contraseñas y la sesión, no llevan scripts de terceros',
    (path) => expect(servesAds(path)).toBe(false),
  )

  it.each(['/%61dmin', '/Admin/x', '//admin', '/admin%2Fx', '/%2561dmin', '/%E0%A4%A'])(
    '%s no: el panel escrito de otra forma, o una ruta que no se decodifica',
    (path) => expect(servesAds(path)).toBe(false),
  )
})

type Script = {
  src: string
  async: boolean
  crossOrigin?: string
  onload?: () => void
}
type Anchor = { top: number; bottom: number; height: number }

// Ejecuta el script inline en un navegador falso: fetch, la dirección, el evento load, el
// <head>, el MutationObserver y requestAnimationFrame son nuestros; los temporizadores, los
// falsos de Vitest.
function browser({
  members = true,
  me = { signedIn: false } as unknown,
  meFails = false,
  meHangs = false,
  framed = false,
  complete = false,
  path = '/seis-pies-bajo-tierra',
  // Las redes de siempre: lo que da el panel antes de guardarse.
  networks = liveNetworks(resolveAds(undefined)) as AdNetwork[],
} = {}) {
  const requests: string[] = []
  const scripts: Script[] = []
  const listeners: Record<string, (() => void)[]> = {}
  const anchors: Anchor[] = []
  const properties = new Map<string, string>()
  let mutate: (() => void) | undefined
  const frames: (() => void)[] = []

  const window: Record<string, unknown> = {
    innerHeight: 800,
    location: { pathname: path },
    setTimeout: (callback: () => void, ms: number) => setTimeout(callback, ms),
    addEventListener: (type: string, listener: () => void) => {
      ;(listeners[type] ??= []).push(listener)
    },
    requestAnimationFrame: (callback: () => void) => frames.push(callback),
    MutationObserver: class {
      constructor(callback: () => void) {
        mutate = callback
      }
      observe() {}
    },
  }
  window.top = framed ? {} : window
  const document = {
    readyState: complete ? 'complete' : 'interactive',
    head: { appendChild: (script: Script) => scripts.push(script) },
    createElement: () => ({}) as Script,
    documentElement: {
      style: { setProperty: (name: string, value: string) => properties.set(name, value) },
    },
    querySelectorAll: () => anchors.map((rect) => ({ getBoundingClientRect: () => rect })),
  }
  const fetch = (url: string) => {
    requests.push(url)
    if (meHangs) return new Promise<Response>(() => {})
    if (meFails) return Promise.reject(new TypeError('Failed to fetch'))
    return Promise.resolve(new Response(JSON.stringify(me), { status: 200 }))
  }

  new Function('window', 'document', 'fetch', adsScript({ members, networks }))(
    window,
    document,
    fetch,
  )

  const settle = () => vi.advanceTimersByTimeAsync(0)
  const sources = () => scripts.map((script) => script.src)
  return {
    requests,
    scripts,
    sources,
    window,
    anchors,
    properties,
    async load() {
      listeners.load?.forEach((listener) => listener())
      await settle()
    },
    settle,
    wait: (ms: number) => vi.advanceTimersByTimeAsync(ms),
    // AdSense termina de cargar: su CMP pone la API TCF (o no, fuera de Europa).
    async adsenseLoaded({ tcf = true } = {}) {
      if (tcf) window.__tcfapi = () => {}
      scripts.find((script) => script.src === ADSENSE_SCRIPT)?.onload?.()
      await settle()
    },
    // Termina de cargar el script de esa dirección.
    async loaded(src: string) {
      scripts.find((script) => script.src === src)?.onload?.()
      await settle()
    },
    // Una mutación de la página y el fotograma siguiente.
    mutate() {
      mutate?.()
      frames.splice(0).forEach((callback) => callback())
    },
  }
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('adsScript', () => {
  it('a un visitante sin sesión le carga AdSense (con crossorigin) y, cuando carga, flower-ads', async () => {
    const page = browser()
    await page.load()
    expect(page.requests).toEqual(['/api/me'])
    expect(page.scripts).toEqual([
      expect.objectContaining({ async: true, src: ADSENSE_SCRIPT, crossOrigin: 'anonymous' }),
    ])
    await page.adsenseLoaded()
    expect(page.scripts[1]).toEqual({ async: true, src: FLOWER_ADS_SCRIPT })
    expect(page.scripts).toHaveLength(2)
  })

  it('flower-ads espera a la API de consentimiento (TCF) de AdSense', async () => {
    const page = browser()
    await page.load()
    await page.adsenseLoaded({ tcf: false })
    await page.wait(1000)
    expect(page.sources()).toEqual([ADSENSE_SCRIPT])
    page.window.__tcfapi = () => {}
    await page.wait(100)
    expect(page.sources()).toEqual([ADSENSE_SCRIPT, FLOWER_ADS_SCRIPT])
  })

  it('sin API TCF (fuera de Europa) flower-ads carga a los 3 s', async () => {
    const page = browser()
    await page.load()
    await page.adsenseLoaded({ tcf: false })
    await page.wait(2900)
    expect(page.sources()).toEqual([ADSENSE_SCRIPT])
    await page.wait(200)
    expect(page.sources()).toEqual([ADSENSE_SCRIPT, FLOWER_ADS_SCRIPT])
  })

  it('si AdSense no carga (bloqueado), tampoco flower-ads: nunca sin el banner de consentimiento', async () => {
    const page = browser()
    await page.load()
    await page.wait(10_000)
    expect(page.sources()).toEqual([ADSENSE_SCRIPT])
  })

  it('a un miembro sin premium también', async () => {
    const page = browser({ me: { signedIn: true, name: 'Torre', premium: false } })
    await page.load()
    await page.adsenseLoaded()
    expect(page.sources()).toEqual([ADSENSE_SCRIPT, FLOWER_ADS_SCRIPT])
  })

  it('a un miembro premium no le carga ninguno', async () => {
    const page = browser({ me: { signedIn: true, name: 'Torre', premium: true } })
    await page.load()
    await page.wait(10_000)
    expect(page.scripts).toEqual([])
  })

  it('si /api/me falla, anuncios: no se sabe que sea premium', async () => {
    const page = browser({ meFails: true })
    await page.load()
    expect(page.sources()).toEqual([ADSENSE_SCRIPT])
  })

  it('si /api/me no responde, anuncios a los 3 s; el botón de cuenta sigue esperando su respuesta', async () => {
    const page = browser({ meHangs: true })
    await page.load()
    await page.wait(2900)
    expect(page.scripts).toEqual([])
    await page.wait(200)
    expect(page.sources()).toEqual([ADSENSE_SCRIPT])
    let answered = false
    void (page.window[SHARED_ME_KEY] as Promise<unknown>).then(() => (answered = true))
    await page.settle()
    expect(answered).toBe(false)
  })

  it('espera al evento load', async () => {
    const page = browser()
    await page.settle()
    expect(page.scripts).toEqual([])
    await page.load()
    expect(page.sources()).toEqual([ADSENSE_SCRIPT])
  })

  it('si la página ya cargó, no espera', async () => {
    const page = browser({ complete: true })
    await page.settle()
    expect(page.sources()).toEqual([ADSENSE_SCRIPT])
  })

  it('con las cuentas apagadas no pide /api/me y carga los anuncios', async () => {
    const page = browser({ members: false })
    await page.load()
    expect(page.requests).toEqual([])
    expect(page.window[SHARED_ME_KEY]).toBeUndefined()
    expect(page.sources()).toEqual([ADSENSE_SCRIPT])
  })

  it('deja la petición a /api/me para el botón de cuenta, ya leída', async () => {
    const page = browser({ me: { signedIn: true, name: 'Torre', premium: false } })
    await expect(page.window[SHARED_ME_KEY]).resolves.toEqual({
      signedIn: true,
      name: 'Torre',
      premium: false,
    })
    expect(page.requests).toEqual(['/api/me'])
  })

  it('dentro de un marco (la vista previa del panel) no carga anuncios', async () => {
    const page = browser({ framed: true })
    await page.load()
    expect(page.scripts).toEqual([])
    // El botón de cuenta del marco sigue teniendo su petición.
    expect(page.requests).toEqual(['/api/me'])
  })

  it.each([
    '/entrar',
    '/entrar/recuperar',
    '/cuenta',
    '/Cuenta/privacidad',
    '/admin/login',
    '/%63uenta',
    '//cuenta',
    '/%2563uenta',
    '/%E0%A4%A',
  ])('en %s no carga anuncios, pero el botón de cuenta tiene su petición', async (path) => {
    const page = browser({ path })
    await page.load()
    await page.wait(10_000)
    expect(page.scripts).toEqual([])
    expect(page.requests).toEqual(['/api/me'])
  })

  it('con un anuncio fijo abajo, --ads-bottom es su alto; al cerrarlo, 0', async () => {
    const page = browser()
    await page.load()
    page.anchors.push({ top: 710, bottom: 800, height: 90 })
    page.mutate()
    expect(page.properties.get('--ads-bottom')).toBe('90px')
    page.anchors.splice(0, 1, { top: 800, bottom: 800, height: 0 })
    page.mutate()
    expect(page.properties.get('--ads-bottom')).toBe('0px')
  })

  it('un anuncio fijo arriba no mueve el Ko-fi', async () => {
    const page = browser()
    await page.load()
    page.anchors.push({ top: 0, bottom: 90, height: 90 })
    page.mutate()
    expect(page.properties.get('--ads-bottom')).toBe('0px')
  })

  describe('con las redes del panel', () => {
    const network = (src: string, extra: Partial<AdNetwork> = {}): AdNetwork => ({
      name: src,
      src,
      crossOrigin: false,
      waitsForConsent: false,
      adsTxt: '',
      ...extra,
    })
    const A = 'https://a.example/a.js'
    const B = 'https://b.example/b.js'
    const LATER = 'https://later.example/later.js'

    it('carga las que no esperan, en su orden y con crossorigin solo si lo llevan', async () => {
      const page = browser({ networks: [network(A, { crossOrigin: true }), network(B)] })
      await page.load()
      expect(page.scripts).toEqual([
        expect.objectContaining({ src: A, crossOrigin: 'anonymous' }),
        expect.objectContaining({ src: B }),
      ])
      expect(page.scripts[1]).not.toHaveProperty('crossOrigin')
    })

    it('las que esperan al consentimiento cargan cuando todas las demás cargaron', async () => {
      const page = browser({
        networks: [network(A), network(LATER, { waitsForConsent: true }), network(B)],
      })
      await page.load()
      page.window.__tcfapi = () => {}
      await page.loaded(A)
      await page.wait(5000)
      expect(page.sources()).toEqual([A, B])
      await page.loaded(B)
      expect(page.sources()).toEqual([A, B, LATER])
    })

    it('sin ninguna que no espere, las que esperan no cargan: no hay banner', async () => {
      const page = browser({ networks: [network(LATER, { waitsForConsent: true })] })
      await page.load()
      page.window.__tcfapi = () => {}
      await page.wait(10_000)
      expect(page.scripts).toEqual([])
    })

    it('una dirección con «</script>» no cierra el script del <head>', () => {
      const html = adsScript({ members: true, networks: [network('https://x.example/</script>')] })
      expect(html).not.toContain('</script>')
    })
  })
})
