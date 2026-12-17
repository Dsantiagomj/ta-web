import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'

import { afterEach, describe, expect, it, vi } from 'vitest'

// PREM-14 (S25): public/sw.js es solo el plan B sin red. Se ejecuta en una vm con `self`,
// `caches` y `fetch` de mentira: lo que se comprueba es qué responde a cada petición y que nunca
// escribe en una caché.
const ORIGIN = 'https://torrentearcano.com'
const MEDIA = 'https://media.torrentearcano.com'
const SOURCE = readFileSync(join(process.cwd(), 'public/sw.js'), 'utf8')

type FakeRequest = { url: string; method: string; mode: string; destination: string }
type Handler = (event: unknown) => void

class FakeCache {
  entries = new Map<string, Response>()
  writes = 0
  async match(key: string | FakeRequest) {
    const hit = this.entries.get(typeof key === 'string' ? key : key.url)
    return hit?.clone()
  }
  async keys() {
    return [...this.entries.keys()].map((url) => ({ url }))
  }
  async put() {
    this.writes += 1
  }
  async add() {
    this.writes += 1
  }
  async addAll() {
    this.writes += 1
  }
  async delete() {
    this.writes += 1
    return false
  }
}

function worker(network: (request: FakeRequest) => Promise<Response>) {
  const handlers: Record<string, Handler> = {}
  const stores: Record<string, FakeCache> = {}
  const caches = {
    open: async (name: string) => (stores[name] ??= new FakeCache()),
  }
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type: string, handler: Handler) => {
      handlers[type] = handler
    },
    skipWaiting: vi.fn(),
    clients: { claim: vi.fn(async () => {}) },
  }
  const fetch = vi.fn(network)
  runInNewContext(SOURCE, { self, caches, fetch, URL, Response, Promise, setTimeout, Set })

  const pages = () => (stores['ta-offline-pages-v1'] ??= new FakeCache())
  const assets = () => (stores['ta-offline-assets-v1'] ??= new FakeCache())

  /** Despacha la petición: `null` si el worker no la toma (sigue su camino normal). */
  function dispatch(request: Partial<FakeRequest> & { url: string }) {
    let answer: Promise<Response> | null = null
    handlers.fetch({
      request: { method: 'GET', mode: 'no-cors', destination: '', ...request },
      respondWith: (value: Promise<Response>) => {
        answer = value
      },
    })
    return answer as Promise<Response> | null
  }

  return { handlers, fetch, pages, assets, dispatch, stores, self }
}

const html = (body: string, status = 200) =>
  new Response(body, { status, headers: { 'Content-Type': 'text/html' } })
const offline = () => Promise.reject(new TypeError('Failed to fetch'))

afterEach(() => {
  vi.useRealTimers()
})

describe('public/sw.js', () => {
  it('al instalarse toma el control enseguida', async () => {
    const sw = worker(offline)
    sw.handlers.install({})
    let waited: Promise<unknown> | undefined
    sw.handlers.activate({ waitUntil: (p: Promise<unknown>) => (waited = p) })
    await waited

    expect(sw.self.skipWaiting).toHaveBeenCalled()
    expect(sw.self.clients.claim).toHaveBeenCalled()
  })

  it('con red, una navegación responde lo de la red aunque haya copia', async () => {
    const sw = worker(async () => html('de la red'))
    sw.pages().entries.set(`${ORIGIN}/un-hierro-particular`, html('la copia'))

    const response = await sw.dispatch({ url: `${ORIGIN}/un-hierro-particular`, mode: 'navigate' })

    expect(await response?.text()).toBe('de la red')
  })

  it('con red, la navegación sale a la red antes de mirar las copias', async () => {
    const order: string[] = []
    const sw = worker(async () => {
      order.push('red')
      return html('de la red')
    })
    const open = sw.pages().match.bind(sw.pages())
    sw.pages().match = async (key) => {
      order.push('copia')
      return open(key)
    }

    await sw.dispatch({ url: `${ORIGIN}/un-hierro-particular`, mode: 'navigate' })

    expect(order[0]).toBe('red')
  })

  it('sin red, una guía guardada sale de la copia, con o sin barra final y consulta', async () => {
    const sw = worker(offline)
    sw.pages().entries.set(`${ORIGIN}/un-hierro-particular`, html('la copia'))

    for (const path of [
      '/un-hierro-particular',
      '/un-hierro-particular/',
      '/un-hierro-particular?x=1#paso-3',
    ]) {
      const response = await sw.dispatch({ url: `${ORIGIN}${path}`, mode: 'navigate' })
      expect(await response?.text()).toBe('la copia')
    }
  })

  it('sin red, una página no guardada sale de /sin-conexion', async () => {
    const sw = worker(offline)
    sw.pages().entries.set(`${ORIGIN}/sin-conexion`, html('no está guardada'))

    const response = await sw.dispatch({ url: `${ORIGIN}/tranquilidad`, mode: 'navigate' })

    expect(await response?.text()).toBe('no está guardada')
  })

  it('sin red y sin copias, la navegación falla como sin worker', async () => {
    const sw = worker(offline)

    await expect(sw.dispatch({ url: `${ORIGIN}/tranquilidad`, mode: 'navigate' })).rejects.toThrow(
      'Failed to fetch',
    )
  })

  it('con copia, un servidor caído (5xx) o una red que no contesta dan la copia', async () => {
    const down = worker(async () => html('error', 503))
    down.pages().entries.set(`${ORIGIN}/un-hierro-particular`, html('la copia'))
    const response = await down.dispatch({
      url: `${ORIGIN}/un-hierro-particular`,
      mode: 'navigate',
    })
    expect(await response?.text()).toBe('la copia')

    vi.useFakeTimers()
    const hanging = worker(() => new Promise<Response>(() => {}))
    hanging.pages().entries.set(`${ORIGIN}/un-hierro-particular`, html('la copia'))
    const slow = hanging.dispatch({ url: `${ORIGIN}/un-hierro-particular`, mode: 'navigate' })
    await vi.advanceTimersByTimeAsync(6000)
    expect(await (await slow)?.text()).toBe('la copia')
  })

  it('sin copia, un 5xx de la red llega tal cual', async () => {
    const sw = worker(async () => html('error', 503))

    const response = await sw.dispatch({ url: `${ORIGIN}/tranquilidad`, mode: 'navigate' })

    expect(response && (await response).status).toBe(503)
  })

  it('nunca toma /api, /cuenta, /entrar ni /admin, ni nada que no sea GET', async () => {
    const sw = worker(offline)
    for (const path of [
      '/api/me',
      '/api/guardadas',
      '/cuenta',
      '/cuenta/perfil',
      '/entrar',
      '/admin',
    ]) {
      expect(sw.dispatch({ url: `${ORIGIN}${path}`, mode: 'navigate' }), path).toBeNull()
      expect(sw.dispatch({ url: `${ORIGIN}${path}`, destination: 'script' }), path).toBeNull()
    }
    expect(
      sw.dispatch({ url: `${ORIGIN}/tranquilidad`, method: 'POST', mode: 'navigate' }),
    ).toBeNull()
    // /cuentas no es /cuenta: una guía podría llamarse así.
    const guide = sw.dispatch({ url: `${ORIGIN}/cuentas-de-arena`, mode: 'navigate' })
    expect(guide).not.toBeNull()
    await expect(guide).rejects.toThrow('Failed to fetch')
    expect(sw.fetch).toHaveBeenCalledTimes(1)
  })

  it('no toma las peticiones de datos ni los scripts de otro origen', () => {
    const sw = worker(offline)

    expect(sw.dispatch({ url: `${ORIGIN}/un-hierro-particular?_rsc=1` })).toBeNull()
    expect(
      sw.dispatch({ url: 'https://umami.example/script.js', destination: 'script' }),
    ).toBeNull()
    expect(sw.dispatch({ url: 'https://other.example/', mode: 'navigate' })).toBeNull()
  })

  it('sin red, los scripts, estilos y fuentes salen de la copia', async () => {
    const sw = worker(offline)
    const files = {
      script: `${ORIGIN}/_next/static/chunks/app.js`,
      style: `${ORIGIN}/_next/static/css/app.css`,
      font: `${ORIGIN}/_next/static/media/font.woff2`,
    }
    for (const [destination, url] of Object.entries(files)) {
      sw.assets().entries.set(url, new Response(destination))
      const response = await sw.dispatch({ url, destination })
      expect(await response?.text()).toBe(destination)
    }
  })

  it('con red, un archivo sale de la red', async () => {
    const sw = worker(async () => new Response('de la red'))
    sw.assets().entries.set(`${ORIGIN}/_next/static/chunks/app.js`, new Response('la copia'))

    const response = await sw.dispatch({
      url: `${ORIGIN}/_next/static/chunks/app.js`,
      destination: 'script',
    })

    expect(await response?.text()).toBe('de la red')
  })

  it('sin red, una imagen de Media vale en cualquier tamaño guardado', async () => {
    const sw = worker(offline)
    sw.assets().entries.set(`${MEDIA}/tranquilidad-paso-1-800x600.webp`, new Response('800'))

    const other = await sw.dispatch({
      url: `${MEDIA}/tranquilidad-paso-1-400x300.webp`,
      destination: 'image',
    })
    const original = await sw.dispatch({
      url: `${MEDIA}/tranquilidad-paso-1.webp`,
      destination: 'image',
    })

    expect(await other?.text()).toBe('800')
    expect(await original?.text()).toBe('800')
    await expect(
      sw.dispatch({ url: `${MEDIA}/tranquilidad-paso-2-400x300.webp`, destination: 'image' }),
    ).rejects.toThrow('Failed to fetch')
  })

  it('nunca escribe en una caché', async () => {
    const sw = worker(async () => html('de la red'))
    await sw.dispatch({ url: `${ORIGIN}/un-hierro-particular`, mode: 'navigate' })
    await sw.dispatch({ url: `${ORIGIN}/_next/static/chunks/app.js`, destination: 'script' })
    await sw.dispatch({ url: `${MEDIA}/a-800x600.webp`, destination: 'image' })

    expect(Object.values(sw.stores).every((store) => store.writes === 0)).toBe(true)
  })
})
