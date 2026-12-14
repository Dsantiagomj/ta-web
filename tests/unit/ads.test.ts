import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  ADSENSE_PUBLISHER,
  ADSENSE_SCRIPT,
  FLOWER_ADS_SCRIPT,
  adsEnabled,
  adsScript,
  servesAds,
} from '@/lib/ads/ads'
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
  it.each(['/', '/seis-pies-bajo-tierra', '/guias-dofus', '/entrar', '/cuenta', '/administrar'])(
    '%s sí',
    (path) => expect(servesAds(path)).toBe(true),
  )

  it.each(['/admin', '/admin/', '/admin/collections/guide-pages'])('%s (el panel) no', (path) =>
    expect(servesAds(path)).toBe(false),
  )

  it.each(['/%61dmin', '/Admin/x', '//admin', '/admin%2Fx', '/%2561dmin', '/%E0%A4%A'])(
    '%s no: el panel escrito de otra forma, o una ruta que no se decodifica',
    (path) => expect(servesAds(path)).toBe(false),
  )
})

describe('ads.txt', () => {
  it('declara la cuenta de AdSense de los scripts como vendedor directo', () => {
    const file = readFileSync(join(process.cwd(), 'public/ads.txt'), 'utf8')
    expect(file).toContain(`google.com, ${ADSENSE_PUBLISHER}, DIRECT, f08c47fec0942fa0`)
    expect(ADSENSE_SCRIPT).toContain(`client=ca-${ADSENSE_PUBLISHER}`)
  })
})

type Script = { src: string; async: boolean; crossOrigin?: string }
type Anchor = { top: number; bottom: number; height: number }

// Ejecuta el script inline en un navegador falso: fetch, el evento load, el <head>, el
// MutationObserver y requestAnimationFrame son nuestros.
function browser({
  members = true,
  me = { signedIn: false } as unknown,
  meFails = false,
  framed = false,
  complete = false,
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
    if (meFails) return Promise.reject(new TypeError('Failed to fetch'))
    return Promise.resolve(new Response(JSON.stringify(me), { status: 200 }))
  }

  new Function('window', 'document', 'fetch', adsScript({ members }))(window, document, fetch)

  const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
  return {
    requests,
    scripts,
    window,
    anchors,
    properties,
    async load() {
      listeners.load?.forEach((listener) => listener())
      await settle()
    },
    settle,
    // Una mutación de la página y el fotograma siguiente.
    mutate() {
      mutate?.()
      frames.splice(0).forEach((callback) => callback())
    },
  }
}

const BOTH = [
  { async: true, src: ADSENSE_SCRIPT, crossOrigin: 'anonymous' },
  { async: true, src: FLOWER_ADS_SCRIPT },
]

describe('adsScript', () => {
  it('a un visitante sin sesión le carga AdSense (con crossorigin) y luego flower-ads', async () => {
    const page = browser()
    await page.load()
    expect(page.requests).toEqual(['/api/me'])
    expect(page.scripts).toEqual(BOTH)
  })

  it('a un miembro sin premium también', async () => {
    const page = browser({ me: { signedIn: true, name: 'Torre', premium: false } })
    await page.load()
    expect(page.scripts).toEqual(BOTH)
  })

  it('a un miembro premium no le carga ninguno', async () => {
    const page = browser({ me: { signedIn: true, name: 'Torre', premium: true } })
    await page.load()
    expect(page.scripts).toEqual([])
  })

  it('si /api/me falla, anuncios: no se sabe que sea premium', async () => {
    const page = browser({ meFails: true })
    await page.load()
    expect(page.scripts).toEqual(BOTH)
  })

  it('espera al evento load', async () => {
    const page = browser()
    await page.settle()
    expect(page.scripts).toEqual([])
    await page.load()
    expect(page.scripts).toHaveLength(2)
  })

  it('si la página ya cargó, no espera', async () => {
    const page = browser({ complete: true })
    await page.settle()
    expect(page.scripts).toEqual(BOTH)
  })

  it('con las cuentas apagadas no pide /api/me y carga los anuncios', async () => {
    const page = browser({ members: false })
    await page.load()
    expect(page.requests).toEqual([])
    expect(page.window[SHARED_ME_KEY]).toBeUndefined()
    expect(page.scripts).toEqual(BOTH)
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
})
