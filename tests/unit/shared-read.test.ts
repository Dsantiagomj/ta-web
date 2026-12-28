import { IncrementalCache } from 'next/dist/server/lib/incremental-cache/index.js'
import { nodeFs } from 'next/dist/server/lib/node-fs-methods.js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import CompressedCache from '@/lib/site/compressed-cache'
import { cachedDoc, cachedList } from '@/lib/site/cached-read'
import {
  MAX_DOCUMENT_READS,
  READ_LIMIT_MS,
  sharedDocumentRead,
  sharedRead,
} from '@/lib/site/shared-read'

// Con la caché vacía (un arranque), unstable_cache llama a la lectura en cada petición: aquí,
// siempre.
vi.mock('next/cache', () => ({ unstable_cache: (read: () => unknown) => read }))
vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('payload', () => ({ getPayload: async () => ({}) }))

/** Una lectura que acaba cuando se le dice. */
function slowRead<T>() {
  const runs: { resolve: (value: T) => void; reject: (error: Error) => void }[] = []
  const read = vi.fn(() => new Promise<T>((resolve, reject) => runs.push({ resolve, reject })))
  return { read, runs }
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 5))

/** Como caduca una etiqueta el servidor: por la caché de Next, que llama a nuestro manejador. */
const expireTag = (tag: string) =>
  new IncrementalCache({
    fs: nodeFs,
    dev: false,
    flushToDisk: false,
    requestHeaders: {},
    maxMemoryCacheSize: 1024,
    previewProps: { previewModeId: 'x', previewModeEncryptionKey: 'x', previewModeSigningKey: 'x' },
    prerenderManifest: {
      version: 4,
      routes: {},
      dynamicRoutes: {},
      notFoundRoutes: [],
    } as never,
    CurCacheHandler: CompressedCache as never,
  }).revalidateTag([tag], { expire: 0 })

describe('una lectura para todas las peticiones que la esperan', () => {
  it('una lectura que falla en el acto no deja nada en marcha', async () => {
    const broken = () => {
      throw new Error('sin base')
    }

    await expect(sharedRead('en-el-acto', broken)).rejects.toThrow('sin base')
    await expect(sharedRead('en-el-acto', async () => 'bien')).resolves.toBe('bien')
  })

  it('lee una vez lo que piden varias a la vez, y cada una recibe su copia', async () => {
    const { read, runs } = slowRead<{ steps: number[] }>()
    const asked = [1, 2, 3].map(() => sharedRead('a', read))
    await settle()
    expect(read).toHaveBeenCalledTimes(1)
    runs[0]!.resolve({ steps: [1, 2] })
    const values = await Promise.all(asked)
    expect(values).toEqual([{ steps: [1, 2] }, { steps: [1, 2] }, { steps: [1, 2] }])
    // Lo que una página cambie en lo suyo no llega a otra.
    values[0]!.steps.push(3)
    expect(values[1]!.steps).toEqual([1, 2])
    expect(values[2]!.steps).toEqual([1, 2])
  })

  it('también cuando no hay nada publicado con ese nombre', async () => {
    const { read, runs } = slowRead<null>()
    const asked = [sharedRead('nada', read), sharedRead('nada', read)]
    await settle()
    runs[0]!.resolve(null)
    expect(await Promise.all(asked)).toEqual([null, null])
  })

  it('no junta lecturas distintas', async () => {
    const read = vi.fn(async () => 1)
    await Promise.all([sharedRead('b', read), sharedRead('c', read)])
    expect(read).toHaveBeenCalledTimes(2)
  })

  it('vuelve a leer cuando ya acabó: guardar es cosa de la caché', async () => {
    const read = vi.fn(async () => 1)
    await sharedRead('d', read)
    await sharedRead('d', read)
    expect(read).toHaveBeenCalledTimes(2)
  })

  it('si falla, falla para todas y la siguiente lo intenta de nuevo', async () => {
    const { read, runs } = slowRead<number>()
    const asked = [sharedRead('e', read), sharedRead('e', read)]
    await settle()
    runs[0]!.reject(new Error('sin base'))
    expect((await Promise.allSettled(asked)).map(({ status }) => status)).toEqual([
      'rejected',
      'rejected',
    ])
    expect(await sharedRead('e', async () => 7)).toBe(7)
  })

  it('quien pide después de una publicación no recibe lo que se leía desde antes', async () => {
    const { read, runs } = slowRead<string>()
    const before = sharedRead('f', read)
    await settle()
    await expireTag('checklists:f')
    const after = sharedRead('f', read)
    await settle()
    expect(read).toHaveBeenCalledTimes(2)
    // La primera acaba la última: no borra la que ya la sustituyó.
    const third = sharedRead('f', read)
    runs[0]!.resolve('viejo')
    expect(await before).toBe('viejo')
    const fourth = sharedRead('f', read)
    await settle()
    expect(read).toHaveBeenCalledTimes(2)
    runs[1]!.resolve('nuevo')
    expect(await Promise.all([after, third, fourth])).toEqual(['nuevo', 'nuevo', 'nuevo'])
  })
})

describe('las lecturas de documentos, de pocas en pocas', () => {
  const documents = (read: (slug: string) => Promise<unknown>) =>
    cachedDoc({
      key: 'prueba',
      collection: 'checklists',
      area: 'checklists',
      label: 'La prueba',
      trimIn: '',
      read,
    })

  it('nunca lee más de las que caben, y acaba todas', async () => {
    let open = 0
    let most = 0
    const load = documents(async (slug) => {
      most = Math.max(most, ++open)
      await settle()
      open--
      if (slug === '2') throw new Error('sin base')
      return slug
    })
    const all = await Promise.allSettled(
      Array.from({ length: MAX_DOCUMENT_READS * 3 }, (_, n) => load(String(n))),
    )
    expect(most).toBe(MAX_DOCUMENT_READS)
    expect(all.filter(({ status }) => status === 'fulfilled')).toHaveLength(all.length - 1)
  })

  it('un documento que lee otros por dentro no espera su propio sitio', async () => {
    const inner = documents(async (slug) => slug)
    const outer = documents(async (slug) => inner(`dentro-${slug}`))
    const slugs = Array.from({ length: MAX_DOCUMENT_READS }, (_, n) => `anidado-${n}`)
    expect(await Promise.all(slugs.map(outer))).toEqual(slugs.map((slug) => `dentro-${slug}`))
  })

  it('ni espera a otra petición que hace cola por lo mismo', async () => {
    const { read: slow, runs } = slowRead<string>()
    const inner = documents(async (slug) => (slug === 'comun' ? 'común' : slow()))
    const outer = documents(async () => {
      await settle()
      return inner('comun')
    })
    const holders = Array.from({ length: MAX_DOCUMENT_READS }, (_, n) => outer(`dueño-${n}`))
    const queued = inner('comun')
    expect(await Promise.all([...holders, queued])).toEqual(
      Array.from({ length: MAX_DOCUMENT_READS + 1 }, () => 'común'),
    )
    expect(runs).toHaveLength(0)
  })

  it('las listas no hacen cola detrás de los documentos', async () => {
    const { read, runs } = slowRead<string>()
    const load = documents(read)
    const busy = Array.from({ length: MAX_DOCUMENT_READS }, (_, n) => load(`cola-${n}`))
    await settle()
    expect(await cachedList('lista', [], async () => 'menú')()).toBe('menú')
    runs.forEach((run) => run.resolve('x'))
    await Promise.all(busy)
  })
})

describe('una lectura que no acaba', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('deja su sitio a las demás y nadie más la espera', async () => {
    let unblock = () => {}
    const hung = Array.from({ length: MAX_DOCUMENT_READS }, (_, n) =>
      sharedDocumentRead(
        `colgada-${n}`,
        () => new Promise<string>((resolve) => n === 0 && (unblock = () => resolve('tarde'))),
      ),
    )
    const waiting = sharedDocumentRead('en-cola', async () => 'bien')

    await vi.advanceTimersByTimeAsync(READ_LIMIT_MS)

    await expect(waiting).resolves.toBe('bien')
    await expect(sharedDocumentRead('colgada-0', async () => 'de nuevo')).resolves.toBe('de nuevo')
    // Si al final contesta, quien la esperaba la recibe, y su sitio no se cede dos veces.
    unblock()
    await expect(hung[0]).resolves.toBe('tarde')
    let reading = 0
    let most = 0
    const all = Array.from({ length: MAX_DOCUMENT_READS * 2 }, (_, n) =>
      sharedDocumentRead(`después-${n}`, async () => {
        most = Math.max(most, ++reading)
        await new Promise((resolve) => setTimeout(resolve, 5))
        reading--
      }),
    )
    await vi.advanceTimersByTimeAsync(50)
    await Promise.all(all)
    expect(most).toBe(MAX_DOCUMENT_READS)
  })

  it('una lista tampoco: quien la pide después la lee de nuevo', async () => {
    void sharedRead('lista-colgada', () => new Promise(() => {}))

    await vi.advanceTimersByTimeAsync(READ_LIMIT_MS)

    await expect(sharedRead('lista-colgada', async () => 'bien')).resolves.toBe('bien')
  })
})
