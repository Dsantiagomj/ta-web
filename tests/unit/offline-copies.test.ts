import { describe, expect, it, vi } from 'vitest'

import {
  ASSETS_CACHE,
  PAGES_CACHE,
  clearCopies,
  pruneCopies,
  saveCopy,
  type CopyDeps,
} from '@/lib/offline/copies'

// PREM-14 (S25): la página guarda la copia de una guía para el service worker. La pide sin
// cookies (nunca guarda nada de la cuenta), guarda sus archivos y le pone el aviso «Sin conexión».
const ORIGIN = 'https://torrentearcano.com'
const MEDIA = 'https://media.torrentearcano.com'

class FakeCache {
  entries = new Map<string, Response>()
  async match(key: string) {
    return this.entries.get(key)?.clone()
  }
  async put(key: string, response: Response) {
    this.entries.set(key, response)
  }
  async delete(key: string) {
    return this.entries.delete(key)
  }
  async keys() {
    return [...this.entries.keys()].map((url) => ({ url }))
  }
}

/** Como en el navegador, una respuesta opaca sigue opaca al clonarla. */
const opaque = (body: string): Response => {
  const response = new Response(body)
  Object.defineProperty(response, 'type', { value: 'opaque' })
  Object.defineProperty(response, 'clone', { value: () => opaque(body) })
  return response
}

/** `cors: false` es Media sin la regla CORS de R2: el navegador rechaza el modo `cors`. */
function setup(files: Record<string, () => Response>, { cors = true } = {}) {
  const stores = new Map<string, FakeCache>()
  const caches = {
    open: async (name: string) => {
      if (!stores.has(name)) stores.set(name, new FakeCache())
      return stores.get(name)!
    },
    delete: vi.fn(async (name: string) => stores.delete(name)),
  }
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    const make = files[url]
    if (!make) throw new TypeError('Failed to fetch')
    if (url.startsWith(MEDIA) && init?.mode === 'no-cors') return opaque('img')
    if (url.startsWith(MEDIA) && !cors) throw new TypeError('CORS')
    return make()
  })
  const deps: CopyDeps = { fetch, caches, origin: ORIGIN }
  const store = (name: string) => stores.get(name) ?? new FakeCache()
  return { deps, fetch, stores, store, caches }
}

const html = (body: string) =>
  new Response(body, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })

const GUIDE = `<html><head><link rel="stylesheet" href="/_next/static/css/app.css"/>
  <script src="/_next/static/chunks/main.js"></script></head>
  <body><img src="${MEDIA}/paso-1-800x600.webp"/></body></html>`

const SITE = {
  [`${ORIGIN}/un-hierro-particular`]: () => html(GUIDE),
  [`${ORIGIN}/_next/static/css/app.css`]: () =>
    new Response('@font-face{src:url(../media/font.woff2)}', {
      headers: { 'Content-Type': 'text/css' },
    }),
  [`${ORIGIN}/_next/static/chunks/main.js`]: () => new Response('js'),
  [`${ORIGIN}/_next/static/media/font.woff2`]: () => new Response('font'),
  [`${MEDIA}/paso-1-800x600.webp`]: () => new Response('img'),
}

describe('saveCopy', () => {
  it('guarda la página con el aviso y todos sus archivos, también las fuentes de la hoja', async () => {
    const { deps, store } = setup(SITE)

    const assets = await saveCopy('/un-hierro-particular', deps)

    expect(assets.sort()).toEqual(
      [
        `${ORIGIN}/_next/static/css/app.css`,
        `${ORIGIN}/_next/static/chunks/main.js`,
        `${ORIGIN}/_next/static/media/font.woff2`,
        `${MEDIA}/paso-1-800x600.webp`,
      ].sort(),
    )
    const page = await store(PAGES_CACHE).match(`${ORIGIN}/un-hierro-particular`)
    expect(page?.headers.get('content-type')).toBe('text/html; charset=utf-8')
    expect(await page?.text()).toContain('<body><p class="off-strip" role="status">')
    expect([...store(ASSETS_CACHE).entries.keys()].sort()).toEqual(assets.sort())
  })

  it('con `strip: false` guarda la página sin el aviso', async () => {
    const { deps, store } = setup(SITE)

    await saveCopy('/un-hierro-particular', deps, { strip: false })

    const page = await store(PAGES_CACHE).match(`${ORIGIN}/un-hierro-particular`)
    expect(await page?.text()).not.toContain('off-strip')
  })

  it('pide todo sin cookies; las imágenes de Media con CORS', async () => {
    const { deps, fetch, store } = setup(SITE)

    await saveCopy('/un-hierro-particular', deps)

    for (const [, init] of fetch.mock.calls) expect(init?.credentials).toBe('omit')
    expect(fetch).toHaveBeenCalledWith(`${MEDIA}/paso-1-800x600.webp`, {
      mode: 'cors',
      credentials: 'omit',
    })
    const image = await store(ASSETS_CACHE).match(`${MEDIA}/paso-1-800x600.webp`)
    expect(image?.type).not.toBe('opaque')
  })

  it('si Media rechaza CORS, guarda la imagen opaca, como antes de la regla', async () => {
    const { deps, fetch, store } = setup(SITE, { cors: false })

    const kept = await saveCopy('/un-hierro-particular', deps)

    expect(fetch).toHaveBeenCalledWith(`${MEDIA}/paso-1-800x600.webp`, {
      mode: 'no-cors',
      credentials: 'omit',
    })
    expect(kept).toContain(`${MEDIA}/paso-1-800x600.webp`)
    const image = await store(ASSETS_CACHE).match(`${MEDIA}/paso-1-800x600.webp`)
    expect(image?.type).toBe('opaque')
  })

  it('una imagen de Media que responde con error no se guarda', async () => {
    const { deps, fetch, store } = setup({
      ...SITE,
      [`${MEDIA}/paso-1-800x600.webp`]: () => new Response('no', { status: 404 }),
    })

    const kept = await saveCopy('/un-hierro-particular', deps)

    expect(kept).not.toContain(`${MEDIA}/paso-1-800x600.webp`)
    expect(store(ASSETS_CACHE).entries.has(`${MEDIA}/paso-1-800x600.webp`)).toBe(false)
    const modes = fetch.mock.calls.filter(([url]) => url.startsWith(MEDIA)).map(([, i]) => i?.mode)
    expect(modes).toEqual(['cors'])
  })

  it('una imagen opaca de antes de la regla se cambia por la de CORS', async () => {
    const { deps, store, caches } = setup(SITE)
    await (await caches.open(ASSETS_CACHE)).put(`${MEDIA}/paso-1-800x600.webp`, opaque('vieja'))

    const kept = await saveCopy('/un-hierro-particular', deps)

    expect(kept).toContain(`${MEDIA}/paso-1-800x600.webp`)
    const image = await store(ASSETS_CACHE).match(`${MEDIA}/paso-1-800x600.webp`)
    expect(image?.type).not.toBe('opaque')
    expect(await image?.text()).toBe('img')
  })

  it('si CORS sigue fallando, la imagen opaca guardada se queda sin bajarla otra vez', async () => {
    const { deps, fetch, store, caches } = setup(SITE, { cors: false })
    await (await caches.open(ASSETS_CACHE)).put(`${MEDIA}/paso-1-800x600.webp`, opaque('vieja'))

    const kept = await saveCopy('/un-hierro-particular', deps)

    expect(kept).toContain(`${MEDIA}/paso-1-800x600.webp`)
    const modes = fetch.mock.calls.filter(([url]) => url.startsWith(MEDIA)).map(([, i]) => i?.mode)
    expect(modes).toEqual(['cors'])
    expect(await (await store(ASSETS_CACHE).match(`${MEDIA}/paso-1-800x600.webp`))?.text()).toBe(
      'vieja',
    )
  })

  it('no vuelve a bajar un archivo que ya está guardado', async () => {
    const { deps, fetch } = setup(SITE)
    await saveCopy('/un-hierro-particular', deps)
    fetch.mockClear()

    await saveCopy('/un-hierro-particular', deps)

    expect(fetch.mock.calls.map(([url]) => url)).toEqual([`${ORIGIN}/un-hierro-particular`])
  })

  it('un archivo que falla no impide guardar la copia', async () => {
    const { deps, store } = setup({ ...SITE, [`${MEDIA}/paso-1-800x600.webp`]: undefined! })

    await saveCopy('/un-hierro-particular', deps)

    expect(await store(PAGES_CACHE).match(`${ORIGIN}/un-hierro-particular`)).toBeDefined()
  })

  it('sin espacio para un archivo (QuotaExceededError) la copia se guarda igual', async () => {
    const { deps, store, caches } = setup(SITE)
    const assets = await caches.open(ASSETS_CACHE)
    assets.put = async (key: string) => {
      if (key.startsWith(MEDIA)) throw new DOMException('full', 'QuotaExceededError')
    }

    const kept = await saveCopy('/un-hierro-particular', deps)

    expect(await store(PAGES_CACHE).match(`${ORIGIN}/un-hierro-particular`)).toBeDefined()
    expect(kept).not.toContain(`${MEDIA}/paso-1-800x600.webp`)
  })

  it('si la página no llega (o no es HTML), falla y no guarda nada', async () => {
    const missing = setup({})
    await expect(saveCopy('/un-hierro-particular', missing.deps)).rejects.toThrow()
    expect(missing.store(PAGES_CACHE).entries.size).toBe(0)

    const notFound = setup({ [`${ORIGIN}/x`]: () => new Response('no', { status: 404 }) })
    await expect(saveCopy('/x', notFound.deps)).rejects.toThrow()

    const json = setup({ [`${ORIGIN}/x`]: () => Response.json({}) })
    await expect(saveCopy('/x', json.deps)).rejects.toThrow()
  })
})

describe('pruneCopies', () => {
  it('quita las páginas que ya no están y los archivos que nadie usa', async () => {
    const { deps, store } = setup(SITE)
    await saveCopy('/un-hierro-particular', deps)
    await store(PAGES_CACHE).put(`${ORIGIN}/tranquilidad`, html('vieja'))
    await store(ASSETS_CACHE).put(`${ORIGIN}/_next/static/chunks/viejo.js`, new Response('v'))

    await pruneCopies(
      { pages: ['/un-hierro-particular'], assets: [`${ORIGIN}/_next/static/chunks/main.js`] },
      deps,
    )

    expect([...store(PAGES_CACHE).entries.keys()]).toEqual([`${ORIGIN}/un-hierro-particular`])
    expect([...store(ASSETS_CACHE).entries.keys()]).toEqual([
      `${ORIGIN}/_next/static/chunks/main.js`,
    ])
  })
})

describe('clearCopies', () => {
  it('borra las dos cachés', async () => {
    const { deps, caches } = setup(SITE)

    await clearCopies(deps)

    expect(caches.delete).toHaveBeenCalledWith(PAGES_CACHE)
    expect(caches.delete).toHaveBeenCalledWith(ASSETS_CACHE)
  })
})
