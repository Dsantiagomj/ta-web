import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const revalidateTag = vi.hoisted(() => vi.fn())
vi.mock('next/cache', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/cache')>()),
  revalidateTag,
}))
vi.mock('@/lib/site/cdn-purge', () => ({ scheduleCdnPurge: vi.fn() }))
const loadSlugLookup = vi.hoisted(() => vi.fn())
vi.mock('@/app/(frontend)/site-data', () => ({ loadSlugLookup }))

import { GET } from '@/app/(frontend)/slug-conocido/route'
import {
  revalidateAchievementPages,
  revalidateAds,
  revalidateChecklists,
  revalidateDofusGuides,
  revalidateGuidePages,
  revalidatePages,
  revalidateRedirects,
  revalidateSiteCopy,
} from '@/collections/revalidate-guides'
import type { SlugLookup } from '@/lib/redirects/known-slugs'
import {
  clearSlugSnapshot,
  SNAPSHOT_HOLD_MS,
  SNAPSHOT_MAX_AGE_MS,
  snapshotAnswer,
} from '@/lib/redirects/slug-snapshot'
import { proxy } from '@/proxy'

// La copia en memoria de la lista de direcciones (src/lib/redirects/slug-snapshot.ts), probada
// con el proxy y la ruta /slug-conocido de verdad: solo se finge la caché de Next, que aplica
// una etiqueta caducada al acabar la petición del guardado, no al llamar a revalidateTag.

/** Lo que la caché de Next devuelve ahora mismo. */
let cached: SlugLookup
const fetcher = vi.fn(async (url: string, init: RequestInit) =>
  GET(new NextRequest(url, { headers: init.headers as Record<string, string> })),
)

const visit = (path: string) => proxy(new NextRequest(`http://localhost:3000${path}`))
const isMissing = (response: Response) =>
  response.headers.get('x-middleware-rewrite') === 'http://localhost:3000/_not-found'
const isPage = (response: Response) => response.headers.get('x-middleware-next') === '1'

/** Un guardado del panel: caduca la etiqueta, y Next la aplica cuando acaba la petición. */
async function save(revalidate: () => void, next: SlugLookup, during?: () => Promise<void>) {
  revalidate()
  await during?.()
  cached = next
}

beforeEach(() => {
  vi.useFakeTimers()
  clearSlugSnapshot()
  cached = { pages: ['guia', 'otra'], redirects: [['vieja', 'guia']] }
  loadSlugLookup.mockImplementation(async () => structuredClone(cached))
  vi.stubGlobal('fetch', fetcher)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('el proxy responde con la copia en memoria', () => {
  it('la primera petición pregunta a /slug-conocido y las siguientes no', async () => {
    expect(isPage(await visit('/guia'))).toBe(true)
    expect(fetcher).toHaveBeenCalledTimes(1)

    expect(isPage(await visit('/otra'))).toBe(true)
    expect(isPage(await visit('/guia/og'))).toBe(true)
    expect(isPage(await visit('/guia/paso/3'))).toBe(true)
    expect(isPage(await visit('/guia/objetos'))).toBe(true)
    expect(isMissing(await visit('/zz-azar'))).toBe(true)
    expect(isMissing(await visit('/zz-azar/og'))).toBe(true)
    expect(isMissing(await visit('/zz-azar/paso/3'))).toBe(true)
    expect(isMissing(await visit('/zz-azar/objetos'))).toBe(true)
    const moved = await visit('/vieja')
    expect(moved.status).toBe(308)
    expect(moved.headers.get('location')).toBe('http://localhost:3000/guia')
    expect(isPage(await visit('/vieja/og'))).toBe(true)

    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(loadSlugLookup).toHaveBeenCalledTimes(1)
  })

  it('pasado su tiempo se vuelve a preguntar: lo escrito fuera del servidor no se queda fuera', async () => {
    await visit('/guia')
    cached = { pages: ['guia', 'importada'], redirects: [] }
    vi.advanceTimersByTime(SNAPSHOT_MAX_AGE_MS)

    expect(isPage(await visit('/importada'))).toBe(true)
    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  it('el proxy y las rutas, que Next compila por separado, comparten la misma copia', async () => {
    await visit('/guia')
    vi.resetModules()
    const otherBundle = await import('@/lib/redirects/slug-snapshot')

    expect(otherBundle.snapshotAnswer('guia')).toEqual({ known: true })
    expect(otherBundle.snapshotAnswer('zz-azar')).toEqual({ known: false })
  })
})

describe('lo que se guarda en el panel se ve en la siguiente visita', () => {
  beforeEach(async () => {
    await visit('/guia')
  })

  it('publicar una página', async () => {
    expect(isMissing(await visit('/nueva'))).toBe(true)
    await save(revalidateGuidePages, { ...cached, pages: [...cached.pages, 'nueva'] })
    expect(isPage(await visit('/nueva'))).toBe(true)
  })

  it('cambiar un slug: la dirección nueva es una página y la vieja redirige', async () => {
    await save(revalidatePages, {
      pages: ['guia', 'otra-nueva'],
      redirects: [...cached.redirects, ['otra', 'otra-nueva']],
    })
    expect(isPage(await visit('/otra-nueva'))).toBe(true)
    const moved = await visit('/otra')
    expect(moved.status).toBe(308)
    expect(moved.headers.get('location')).toBe('http://localhost:3000/otra-nueva')
  })

  it('despublicar una página', async () => {
    await save(revalidateChecklists, { ...cached, pages: ['guia'] })
    expect(isMissing(await visit('/otra'))).toBe(true)
  })

  it('crear una redirección', async () => {
    expect(isMissing(await visit('/antigua'))).toBe(true)
    await save(revalidateRedirects, { ...cached, redirects: [['antigua', 'guia']] })
    expect((await visit('/antigua')).status).toBe(308)
  })

  it.each([
    ['guías', revalidateGuidePages],
    ['logros', revalidateAchievementPages],
    ['guías de Dofus', revalidateDofusGuides],
    ['checklists', revalidateChecklists],
    ['páginas sueltas', revalidatePages],
    ['redirecciones', revalidateRedirects],
  ])('caducar la lista de %s tira la copia', (_, revalidate) => {
    expect(snapshotAnswer('guia')).toEqual({ known: true })
    revalidate()
    expect(snapshotAnswer('guia')).toBeNull()
  })

  it('lo que no cambia ninguna dirección la deja', () => {
    revalidateSiteCopy()
    revalidateAds()
    expect(snapshotAnswer('guia')).toEqual({ known: true })
  })

  it('una visita mientras Next aún no aplicó la etiqueta no guarda la lista vieja', async () => {
    await save(revalidateGuidePages, { ...cached, pages: [...cached.pages, 'nueva'] }, async () => {
      expect(isMissing(await visit('/nueva'))).toBe(true)
    })
    expect(isPage(await visit('/nueva'))).toBe(true)
  })

  it('una lectura que empezó antes del guardado y acaba después tampoco', async () => {
    vi.advanceTimersByTime(SNAPSHOT_MAX_AGE_MS)
    let finish = () => {}
    const old = structuredClone(cached)
    loadSlugLookup.mockImplementationOnce(
      () => new Promise((resolve) => (finish = () => resolve(old))),
    )
    const slow = visit('/guia')
    await vi.waitFor(() => expect(loadSlugLookup).toHaveBeenCalledTimes(2))
    await save(revalidateGuidePages, { ...cached, pages: [...cached.pages, 'nueva'] })
    finish()
    await slow

    expect(snapshotAnswer('guia')).toBeNull()
    expect(isPage(await visit('/nueva'))).toBe(true)
  })

  it('tras el guardado pregunta en cada visita un rato, y luego vuelve a la copia', async () => {
    revalidateGuidePages()
    fetcher.mockClear()
    await visit('/guia')
    await visit('/guia')
    expect(fetcher).toHaveBeenCalledTimes(2)

    vi.advanceTimersByTime(SNAPSHOT_HOLD_MS)
    await visit('/guia')
    await visit('/guia')
    expect(fetcher).toHaveBeenCalledTimes(3)
  })
})

describe('si la lista no se puede leer', () => {
  it('ninguna página pasa a 404: decide la página', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    loadSlugLookup.mockRejectedValue(new Error('sin base'))
    fetcher.mockImplementationOnce(
      async () => new Response('Internal Server Error', { status: 500 }),
    )
    expect(isPage(await visit('/guia'))).toBe(true)
    // Ni cuando la petición no llega a responder.
    expect(isPage(await visit('/guia'))).toBe(true)
    expect(snapshotAnswer('guia')).toBeNull()
  })

  it('un fallo no se guarda: la siguiente lectura buena vuelve a servir', async () => {
    loadSlugLookup.mockRejectedValueOnce(new Error('sin base'))
    expect(isPage(await visit('/zz-azar'))).toBe(true)
    expect(isMissing(await visit('/zz-azar'))).toBe(true)
  })

  it('con la copia al día, un fallo de la base no se nota', async () => {
    await visit('/guia')
    loadSlugLookup.mockRejectedValue(new Error('sin base'))
    expect(isPage(await visit('/otra'))).toBe(true)
    expect(isMissing(await visit('/zz-azar'))).toBe(true)
  })
})
