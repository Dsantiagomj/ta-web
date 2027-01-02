import { randomBytes } from 'node:crypto'
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { zstdCompress, zstdDecompress, zstdDecompressSync } from 'node:zlib'
import { IncrementalCache } from 'next/dist/server/lib/incremental-cache/index.js'
import { nodeFs } from 'next/dist/server/lib/node-fs-methods.js'
import { getRouteCacheKey } from 'next/dist/server/lib/route-cache-key.js'
import ResponseCache from 'next/dist/server/response-cache/index.js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import CompressedCache, { CompressedStore } from '@/lib/site/compressed-cache'

// Todo pasa por las clases de Next que usa el servidor (IncrementalCache y ResponseCache), no por
// los métodos del manejador: si una versión de Next cambia cómo lo llama, se ve aquí.

const compressing = vi.hoisted(() => ({ count: 0 }))
vi.mock('node:zlib', async (original) => {
  const zlib = await original<typeof import('node:zlib')>()
  return {
    ...zlib,
    zstdCompress: vi.fn((raw, options, done) => {
      compressing.count++
      zlib.zstdCompress(raw, options, (error, packed) => {
        compressing.count--
        done(error, packed)
      })
    }),
    zstdDecompress: vi.fn(zlib.zstdDecompress),
    zstdDecompressSync: vi.fn(zlib.zstdDecompressSync),
  }
})

const NextCache = createRequire(import.meta.url)(
  'next/dist/server/lib/incremental-cache/file-system-cache.js',
).default as { memoryCache?: CompressedStore }

const TAGS_HEADER = 'x-next-cache-tags'
const MB = 1024 * 1024

let build: string
beforeEach(() => {
  build = mkdtempSync(join(tmpdir(), 'compressed-cache-'))
  NextCache.memoryCache = undefined
})
afterEach(() => {
  rmSync(build, { recursive: true, force: true })
  vi.restoreAllMocks()
})

type Handler = 'el de Next' | 'el nuestro' | 'el nuestro sin nada abierto'

/** Como lo crea Next: uno por petición. */
const request = (handler: Handler = 'el nuestro', maxMemoryCacheSize = 50 * MB) => {
  // Con todo cerrado, cada lectura descomprime.
  if (handler === 'el nuestro sin nada abierto') {
    NextCache.memoryCache ??= new CompressedStore(maxMemoryCacheSize, 0)
  }
  return new IncrementalCache({
    fs: nodeFs,
    dev: false,
    flushToDisk: false,
    serverDistDir: build,
    requestHeaders: {},
    maxMemoryCacheSize,
    previewProps: { previewModeId: 'x', previewModeEncryptionKey: 'x', previewModeSigningKey: 'x' },
    prerenderManifest: {
      version: 4,
      routes: {},
      dynamicRoutes: {},
      notFoundRoutes: [],
    } as never,
    CurCacheHandler: handler === 'el de Next' ? undefined : (CompressedCache as never),
  })
}

const PAGE = { kind: 'APP_PAGE', sourceRoute: '/[slug]/page' } as never
const ROUTE = { kind: 'APP_ROUTE', sourceRoute: '/[slug]/og/route' } as never
const DAY = { revalidate: 86_400, expire: 31_536_000 }

const page = (html: string, tags = 'sin-etiqueta') => ({
  kind: 'APP_PAGE' as never,
  html,
  rscData: Buffer.from(`0:${html}`),
  headers: { [TAGS_HEADER]: tags, 'x-nextjs-stale-time': '300' },
  postponed: undefined,
  status: undefined,
  segmentData: new Map([
    ['/_tree', Buffer.from([0, 255, 254, 10])],
    ['/_full', Buffer.from(`0:${html}`)],
  ]),
})

const data = (body: string, tags: string[] = []) => ({
  kind: 'FETCH' as never,
  data: { headers: {}, body, status: 200, url: '' },
  tags,
  revalidate: 86_400,
})

type Cache = IncrementalCache
const readPage = (cache: Cache, path: string, route = PAGE) =>
  cache.get(path, {
    kind: (route as { kind: string }).kind as never,
    route,
    isFallback: false,
    isRoutePPREnabled: false,
  })
const savePage = (cache: Cache, path: string, value: unknown, route = PAGE, cacheControl = DAY) =>
  cache.set(path, value as never, { route, isFallback: false, cacheControl } as never)
const readData = (cache: Cache, key: string, tags: string[] = [], softTags: string[] = []) =>
  cache.get(key, { kind: 'FETCH' as never, tags, softTags, revalidate: 86_400 })
const saveData = (cache: Cache, key: string, body: string, tags: string[] = []) =>
  cache.set(key, data(body, tags) as never, { fetchCache: true, tags })

const store = () => NextCache.memoryCache!
/** Espera a que acaben las compresiones en marcha. */
const packed = () => vi.waitFor(() => expect(compressing.count).toBe(0), { interval: 5 })
const tick = () => new Promise((resolve) => setTimeout(resolve, 5))

const files = (dir: string): string[] =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)

// Lo mismo contra el manejador de Next y contra el nuestro: es lo que no puede cambiar.
describe.each<Handler>(['el de Next', 'el nuestro', 'el nuestro sin nada abierto'])(
  'caché de páginas y datos: %s',
  (handler) => {
    const LONG = 'Misión «Ñandú» — 1 000 kamas… 🥚 '.repeat(500)

    it.each([
      ['una página', '/pagina', page(LONG), PAGE],
      ['una página sin segmentos', '/simple', { ...page('a'), segmentData: undefined }, PAGE],
      ['un 404', '/no-esta', { ...page('404'), status: 404 }, PAGE],
      ['un 404 sin contenido', '/nada', null, PAGE],
      ['una redirección', '/vieja', { kind: 'REDIRECT', props: { to: '/nueva', n: 308 } }, PAGE],
      [
        'una imagen de /og',
        '/pagina/og',
        {
          kind: 'APP_ROUTE',
          body: Buffer.from([137, 80, 78, 71, 0, 255, 254, 128]),
          headers: { 'content-type': 'image/png', 'set-cookie': ['a=1', 'b=2'] },
          status: 200,
        },
        ROUTE,
      ],
      [
        'una ruta vacía',
        '/vacia',
        { kind: 'APP_ROUTE', body: Buffer.alloc(0), headers: {}, status: 204 },
        ROUTE,
      ],
    ])('%s vuelve idéntica, también a otra petición', async (_name, path, value, route) => {
      await savePage(request(handler), path, value, route)
      // En el acto, y después de comprimirse.
      expect((await readPage(request(handler), path, route))?.value).toStrictEqual(value)
      await packed()
      const entry = await readPage(request(handler), path, route)
      expect(entry?.value).toStrictEqual(value)
      expect(entry).toMatchObject({ cacheControl: DAY })
      expect(entry?.isStale).toBeUndefined()
    })

    it('una lectura de datos vuelve idéntica', async () => {
      const body = JSON.stringify({ title: LONG, missing: null })
      await saveData(request(handler), 'lectura', body)
      await packed()
      const entry = await readData(request(handler), 'lectura')
      expect(entry).toMatchObject({ isStale: false, value: { data: { body }, revalidate: 86_400 } })
    })

    it('lo que no se ha guardado no está', async () => {
      expect(await readPage(request(handler), '/nunca')).toBeNull()
      expect(await readData(request(handler), 'nunca')).toBeNull()
    })

    it('publicar caduca las páginas y los datos con esa etiqueta, y solo esos', async () => {
      const tag = `guia-${handler}`
      await savePage(request(handler), '/con', page('con', `otra,${tag}`))
      await savePage(request(handler), '/sin', page('sin', 'otra'))
      await saveData(request(handler), 'con', '1', [tag])
      await saveData(request(handler), 'ruta', '1')
      await saveData(request(handler), 'sin', '1', ['otra'])
      await packed()
      await tick()
      await request(handler).revalidateTag([tag], { expire: 0 })

      const cache = request(handler)
      expect(await readPage(cache, '/con')).toBeNull()
      expect(await readData(cache, 'con', [tag])).toBeNull()
      // La etiqueta implícita de la ruta (revalidatePath).
      expect(await readData(cache, 'ruta', [], [tag])).toBeNull()
      expect((await readPage(cache, '/sin'))?.value).toMatchObject({ html: 'sin' })
      expect(await readData(cache, 'sin', ['otra'])).toMatchObject({ isStale: false })

      // Lo que se genera después vale.
      await tick()
      await savePage(request(handler), '/con', page('nueva', tag))
      expect((await readPage(request(handler), '/con'))?.value).toMatchObject({ html: 'nueva' })
    })

    it('una etiqueta que caduca más tarde deja lo guardado como «stale», no lo quita', async () => {
      const tag = `luego-${handler}`
      await savePage(request(handler), '/luego', page('vieja', tag))
      await saveData(request(handler), 'luego', '1', [tag])
      await packed()
      await tick()
      await request(handler).revalidateTag([tag], { expire: 0.5 })
      expect(await readPage(request(handler), '/luego')).toMatchObject({
        isStale: true,
        value: { html: 'vieja' },
      })
      expect(await readData(request(handler), 'luego', [tag])).toMatchObject({ isStale: true })
      await new Promise((resolve) => setTimeout(resolve, 520))
      expect(await readPage(request(handler), '/luego')).toBeNull()
      expect(await readData(request(handler), 'luego', [tag])).toBeNull()
    })

    it('pasado su tiempo se sirve mientras se renueva; pasado su límite, se espera a la nueva', async () => {
      await savePage(request(handler), '/minuto', page('a'), PAGE, { revalidate: 0.01, expire: 60 })
      await savePage(request(handler), '/fin', page('a'), PAGE, { revalidate: 0.01, expire: 0.02 })
      await new Promise((resolve) => setTimeout(resolve, 40))
      expect(await readPage(request(handler), '/minuto')).toMatchObject({ isStale: true })
      expect(await readPage(request(handler), '/fin')).toMatchObject({ isStale: -1 })
    })

    it('lee lo que dejó el build, hasta que caduca, y no escribe nada', async () => {
      const tag = `build-${handler}`
      const dir = join(build, 'app')
      mkdirSync(dir, { recursive: true })
      writeFileSync(join(dir, 'icono.body'), Buffer.from([1, 0, 255]))
      const key = getRouteCacheKey('/icono', ROUTE)
      const meta = {
        status: 200,
        headers: { [TAGS_HEADER]: tag },
        routeCache: { key, isFallback: false, owner: ROUTE },
      }
      writeFileSync(join(dir, 'icono.meta'), JSON.stringify(meta))
      const before = files(build)

      for (let visit = 0; visit < 2; visit++) {
        const entry = await readPage(request(handler), '/icono', ROUTE)
        expect(entry?.value).toMatchObject({ kind: 'APP_ROUTE', body: Buffer.from([1, 0, 255]) })
        await packed()
      }
      await savePage(request(handler), '/otra', page('otra'))
      await saveData(request(handler), 'otra', '1')
      await tick()
      await request(handler).revalidateTag([tag], { expire: 0 })
      expect(await readPage(request(handler), '/icono', ROUTE)).toBeNull()
      expect(files(build)).toEqual(before)
    })
  },
)

describe('publicar mientras se genera', () => {
  /** Una visita como la hace Next: lee la guardada o genera una, y la guarda. */
  const visit = (render: () => Promise<string>, tag: string) =>
    new ResponseCache({ minimalMode: false, route: PAGE } as never).get(
      '/guia',
      async () => {
        const html = await render()
        const value = { ...page(html, tag), html: { toUnchunkedString: async () => html } }
        return { value, cacheControl: DAY } as never
      },
      { incrementalCache: request(), routeKind: 'APP_PAGE' as never },
    )

  const html = async (render: () => Promise<string>, tag: string) => {
    const entry = (await visit(render, tag)) as unknown as {
      value: { html: string | { toUnchunkedString(stream: true): Promise<string> } }
    }
    const { html } = entry.value
    return typeof html === 'string' ? html : html.toUnchunkedString(true)
  }

  it('la página hecha con lo de antes no se sirve en la visita siguiente', async () => {
    const tag = 'durante'
    let content = 'primera'
    const slow = async () => {
      const read = content
      await tick()
      // Se publica cuando la página ya leyó los datos.
      content = 'segunda'
      await request().revalidateTag([tag], { expire: 0 })
      await tick()
      return read
    }
    expect(await html(slow, tag)).toBe('primera')
    expect(await html(async () => content, tag)).toBe('segunda')
    // Y esta ya se queda.
    expect(await html(async () => 'no se genera', tag)).toBe('segunda')
  })

  it('dos publicaciones seguidas: queda la última', async () => {
    const tag = 'dos'
    let content = 'cero'
    const during = (next: string) => async () => {
      const read = content
      await tick()
      content = next
      await request().revalidateTag([tag], { expire: 0 })
      await tick()
      return read
    }
    expect(await html(during('una'), tag)).toBe('cero')
    expect(await html(during('dos'), tag)).toBe('una')
    expect(await html(async () => content, tag)).toBe('dos')
  })

  it('lo mismo con una lectura de datos, aunque la pidan dos partes de la página a la vez', async () => {
    const cache = request()
    expect(await readData(cache, 'menu', ['menu'])).toBeNull()
    expect(await readData(cache, 'menu', ['menu'])).toBeNull()
    await tick()
    await request().revalidateTag(['menu'])
    await tick()
    await saveData(cache, 'menu', 'viejo', ['menu'])
    await saveData(cache, 'menu', 'viejo', ['menu'])
    expect(await readData(request(), 'menu', ['menu'])).toBeNull()
  })

  it('una segunda lectura en la misma petición no adelanta la fecha', async () => {
    const cache = request()
    await readData(cache, 'doble', ['doble'])
    await tick()
    await request().revalidateTag(['doble'], { expire: 0 })
    await tick()
    await readData(cache, 'doble', ['doble'])
    await saveData(cache, 'doble', 'vieja', ['doble'])
    expect(await readData(request(), 'doble', ['doble'])).toBeNull()
  })

  // Next no lee antes un unstable_cache que va dentro de otro: solo lo guarda.
  it('lo que se guarda sin haberlo pedido antes cuenta desde que empezó la petición', async () => {
    const cache = request()
    await tick()
    await request().revalidateTag(['anidada'], { expire: 0 })
    await tick()
    await saveData(cache, 'anidada', 'vieja', ['anidada'])
    expect(await readData(request(), 'anidada', ['anidada'])).toBeNull()
    await saveData(request(), 'anidada', 'nueva', ['anidada'])
    expect(await readData(request(), 'anidada', ['anidada'])).toMatchObject({ isStale: false })
  })

  it('una petición larga no fecha lo que guarda en su primera lectura', async () => {
    const start = performance.now()
    const clock = vi.spyOn(performance, 'now').mockReturnValue(start)
    const cache = request()
    await readData(cache, 'vivo')
    await saveData(cache, 'vivo', '1')
    clock.mockReturnValue(start + 2 * 86_400_000)
    expect(await readData(cache, 'vivo')).toMatchObject({ isStale: true })
    await saveData(cache, 'vivo', '2')
    expect(await readData(cache, 'vivo')).toMatchObject({ isStale: false })
  })
})

describe('el almacén comprimido', () => {
  const HTML = '<p>Lee la guía y sigue los pasos…</p>'.repeat(5_000)

  it('ocupa mucho menos que las páginas', async () => {
    await savePage(request('el nuestro sin nada abierto'), '/grande', page(HTML))
    const raw = store().currentSize
    await packed()
    expect(raw).toBeGreaterThan(HTML.length)
    expect(store().currentSize).toBeLessThan(raw / 8)
  })

  it('guardar otra vez lo mismo no suma', async () => {
    await savePage(request(), '/x', page(HTML))
    await packed()
    const once = store().currentSize
    await savePage(request(), '/x', page(HTML))
    await savePage(request(), '/x', page(HTML))
    await packed()
    expect(store().currentSize).toBe(once)
    expect(store().size).toBe(1)
  })

  /** De una en una: con las tres comprimiéndose a la vez, cuál queda cerrada depende del azar. */
  const saveThree = async (cache: () => Cache) => {
    for (const key of ['a', 'b', 'c']) {
      await saveData(cache(), key, key.repeat(10_000))
      await packed()
    }
  }

  it('las más vistas se quedan abiertas, y las demás se cierran sin salir', async () => {
    const opened = vi.mocked(zstdDecompress)
    const limit = 100_000
    const cache = () => request('el nuestro', limit)
    await saveThree(cache)
    // Caben dos abiertas: «a» se cerró al llegar «c».
    opened.mockClear()
    await readData(cache(), 'c')
    await readData(cache(), 'b')
    expect(opened).toHaveBeenCalledTimes(0)
    for (let i = 0; i < 3; i++) {
      const entry = await readData(cache(), 'a')
      expect(entry).toMatchObject({ value: { data: { body: 'a'.repeat(10_000) } } })
    }
    expect(opened).toHaveBeenCalledTimes(1)
    // La que hacía más que no se veía era «c».
    await readData(cache(), 'b')
    expect(opened).toHaveBeenCalledTimes(1)
    await readData(cache(), 'c')
    expect(opened).toHaveBeenCalledTimes(2)
    expect(store().currentSize).toBeGreaterThan(20_000)
    expect(store().currentSize).toBeLessThan(limit / 4)
  })

  it('lo cerrado se abre en otro hilo, y si eso falla, al leerlo', async () => {
    const cache = () => request('el nuestro', 100_000)
    await saveThree(cache)
    vi.mocked(zstdDecompress).mockClear()
    vi.mocked(zstdDecompressSync).mockClear()
    const a = { value: { data: { body: 'a'.repeat(10_000) } } }
    // Dos a la vez, y «b» se cierra para abrir «a».
    const both = await Promise.all([readData(cache(), 'a'), readData(cache(), 'a')])
    expect(both).toMatchObject([a, a])
    expect(zstdDecompress).toHaveBeenCalledTimes(1)
    expect(zstdDecompressSync).toHaveBeenCalledTimes(0)

    vi.mocked(zstdDecompress).mockImplementationOnce(((
      _packed: unknown,
      _options: unknown,
      done: (error: Error) => void,
    ) => queueMicrotask(() => done(new Error('zstd')))) as never)
    expect(await readData(cache(), 'b')).toMatchObject({
      value: { data: { body: 'b'.repeat(10_000) } },
    })
    expect(zstdDecompressSync).toHaveBeenCalledTimes(1)
  })

  it('una página reabierta no retiene lo descomprimido entero', async () => {
    const cache = () => request('el nuestro sin nada abierto')
    await savePage(cache(), '/grande', { ...page(HTML), rscData: Buffer.alloc(50_000, 1) })
    await packed()
    const { value } = (await readPage(cache(), '/grande')) as unknown as {
      value: { rscData: Buffer }
    }
    expect(value.rscData).toEqual(Buffer.alloc(50_000, 1))
    expect(value.rscData.buffer.byteLength).toBeLessThan(HTML.length)
  })

  it('lo que se guarda mientras se abre la versión anterior es lo que se lee', async () => {
    const cache = () => request('el nuestro', 100_000)
    await saveThree(cache)
    const reading = readData(cache(), 'a')
    await saveData(cache(), 'a', 'nueva')
    expect(await reading).toMatchObject({ value: { data: { body: 'nueva' } } })
    await packed()
    expect(await readData(cache(), 'a')).toMatchObject({ value: { data: { body: 'nueva' } } })
  })

  it('al llegar al tope sale lo que hace más que no se usa, y se avisa', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const limit = 10_000
    const noise = () => Buffer.from(crypto.getRandomValues(new Uint8Array(3_000))).toString('hex')
    const save = async (key: string) => {
      await saveData(request('el nuestro', limit), key, noise())
      await packed()
    }
    await save('a')
    await save('b')
    await readData(request(), 'a')
    expect(warn).not.toHaveBeenCalled()
    await save('c')
    expect(store().currentSize).toBeLessThanOrEqual(limit)
    expect(await readData(request(), 'b')).toBeNull()
    expect(await readData(request(), 'a')).not.toBeNull()
    expect(await readData(request(), 'c')).not.toBeNull()
    // Avisa como mucho una vez por hora, con las que han salido desde el último aviso.
    await save('d')
    await save('e')
    expect(warn).toHaveBeenCalledTimes(1)
    const later = performance.now() + 60 * 60_000
    vi.spyOn(performance, 'now').mockReturnValue(later)
    await save('f')
    expect(warn).toHaveBeenCalledTimes(2)
    expect(warn).toHaveBeenLastCalledWith(expect.stringContaining('Han salido 3 entradas'))
  })

  it('sin sitio salen antes las tarjetas, sin aviso; si sale otra cosa, el aviso dice qué lo ocupa', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const full = new CompressedStore(7 * MB, 2 * MB)
    const add = async (key: string, value: unknown) => {
      full.set(key, { value: value as never, lastModified: 1 })
      await packed()
    }
    const sized = (size: number) => ({ ...page(''), rscData: randomBytes(size) })
    const card = { kind: 'APP_ROUTE', body: randomBytes(1.5 * MB), headers: {}, status: 200 }
    const kept = (keys: string[]) => keys.filter((key) => full.get(key))

    await add('/a', sized(MB))
    await add('lectura', data('x'.repeat(1.5 * MB)))
    for (const key of ['/a/og', '/b/og', '/c/og']) await add(key, card)
    expect(kept(['/a', 'lectura', '/a/og', '/b/og', '/c/og'])).toEqual([
      '/a',
      'lectura',
      '/b/og',
      '/c/og',
    ])
    await add('/b', sized(4 * MB))
    expect(kept(['/b/og', '/c/og', '/a', 'lectura', '/b'])).toEqual(['/a', 'lectura', '/b'])
    expect(warn).not.toHaveBeenCalled()

    await add('/c', sized(MB))
    expect(kept(['/a', 'lectura', '/b', '/c'])).toEqual(['lectura', '/b', '/c'])
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      expect.stringMatching(
        /Han salido 1 entradas.*Guarda páginas: 2 \(5\.0 MB\); tarjetas: 0 \(0\.0 MB\); lecturas: 1 \(0\.0 MB\); sin comprimir: 1\.5 MB\./,
      ),
    )
  })

  it('una imagen no se guarda también abierta: comprimida ya ocupa lo mismo', async () => {
    const body = randomBytes(50_000)
    const card = { kind: 'APP_ROUTE', body, headers: {}, status: 200 }
    await savePage(request(), '/a/og', card, ROUTE)
    await packed()
    vi.mocked(zstdDecompress).mockClear()
    for (let visit = 0; visit < 2; visit++) {
      expect((await readPage(request(), '/a/og', ROUTE))?.value).toStrictEqual(card)
    }
    expect(store().currentSize).toBeLessThan(51_000)
    // Abrirla es copiarla: no hace falta otro hilo.
    expect(zstdDecompress).not.toHaveBeenCalled()
  })

  it('con la caché llena, abrir una entrada echa a otras y no a ella', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const full = new CompressedStore(100_000)
    const add = async (key: string, value: Buffer) => {
      full.set(key, { value: value as never, lastModified: 1 })
      await packed()
    }
    await add('la más antigua', Buffer.alloc(20_000, 1))
    await add('la que la cierra', Buffer.alloc(8_000, 1))
    for (const key of ['f1', 'f2', 'f3']) await add(key, randomBytes(27_000))
    expect(full.size).toBe(5)
    await full.prepare('la más antigua')
    expect(full.currentSize).toBeLessThanOrEqual(100_000)
    // Salen las dos que hacía más que no se usaban, hasta que cabe.
    expect(['la que la cierra', 'f1'].map((key) => full.get(key))).toEqual([undefined, undefined])
    expect(['f2', 'f3', 'la más antigua'].every((key) => full.get(key))).toBe(true)
  })

  it('guardar mientras se abre la versión anterior la deja fuera del todo', async () => {
    const save = async (into: CompressedStore, key: string, value: string) => {
      into.set(key, { value: value as never, lastModified: 1 })
      await packed()
    }
    const alone = new CompressedStore(100_000)
    await save(alone, 'k', 'nueva')

    const store = new CompressedStore(100_000)
    await save(store, 'k', 'x'.repeat(20_000))
    await save(store, 'otra', 'y'.repeat(20_000)) // Cierra «k».
    let finish = () => {}
    vi.mocked(zstdDecompress).mockImplementationOnce(((
      raw: Buffer,
      _options: unknown,
      done: (error: null, raw: Buffer) => void,
    ) => {
      finish = () => done(null, zstdDecompressSync(raw))
    }) as never)
    const opening = store.prepare('k')
    await save(store, 'k', 'nueva')
    finish()
    await opening
    const before = store.currentSize
    await save(store, 'otra', 'nueva')
    expect(before).toBeGreaterThan(20_000)
    await save(alone, 'otra', 'nueva')
    expect(store.currentSize).toBe(alone.currentSize)
    expect(store.get('k')?.value).toBe('nueva')
  })

  it('lo que no cabe ni solo no se guarda, no deja la versión anterior y no echa a las demás', async () => {
    const cache = () => request('el nuestro', 5_000)
    await saveData(cache(), 'k', 'pequeña')
    await saveData(cache(), 'otra', 'pequeña')
    await saveData(cache(), 'k', 'x'.repeat(20_000))
    expect(await readData(cache(), 'k')).toBeNull()
    expect(await readData(cache(), 'otra')).not.toBeNull()
  })

  it('guarda lecturas de más de 2 MB, el tope que pone Next a las suyas', async () => {
    const body = 'x'.repeat(3 * MB)
    await saveData(request(), 'enorme', body)
    await packed()
    expect(await readData(request(), 'enorme')).toMatchObject({ value: { data: { body } } })
  })

  it('si no se puede comprimir o abrir, no está guardado: se genera de nuevo, sin error', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const cache = () => request('el nuestro sin nada abierto')
    const broken = new Error('zstd')
    vi.mocked(zstdCompress).mockImplementationOnce(((
      _raw: unknown,
      _options: unknown,
      done: (error: Error) => void,
    ) => queueMicrotask(() => done(broken))) as never)
    await saveData(cache(), 'k', '1')
    await tick()
    expect(await readData(cache(), 'k')).toBeNull()

    await saveData(cache(), 'k', '2')
    await packed()
    vi.mocked(zstdDecompressSync).mockImplementationOnce(() => {
      throw broken
    })
    expect(await readData(cache(), 'k')).toBeNull()
    expect(store().currentSize).toBe(0)
    expect(error).toHaveBeenCalledTimes(2)

    await saveData(cache(), 'k', '3')
    await packed()
    expect(await readData(cache(), 'k')).toMatchObject({ value: { data: { body: '3' } } })
  })

  it('una compresión lenta no pisa lo que se guardó después', async () => {
    let finish = () => {}
    vi.mocked(zstdCompress).mockImplementationOnce(((
      _raw: Buffer,
      _options: unknown,
      done: (error: null, packed: Buffer) => void,
    ) => {
      finish = () => done(null, Buffer.from('vieja'))
    }) as never)
    await saveData(request(), 'k', 'vieja')
    await saveData(request(), 'k', 'nueva')
    await packed()
    finish()
    expect(await readData(request(), 'k')).toMatchObject({ value: { data: { body: 'nueva' } } })
  })
})
