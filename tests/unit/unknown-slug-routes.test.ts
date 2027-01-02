import { beforeEach, describe, expect, it, vi } from 'vitest'

import { clearSlugSnapshot } from '@/lib/redirects/slug-snapshot'

// Las rutas que reciben un slug y el proxy deja pasar sin preguntar (/api/… y /compacto/…): un slug
// que no es de ninguna página se contesta sin leer su documento, porque esa lectura guarda una
// entrada en la caché, vacía, por cada dirección inventada (src/lib/site/cached-read.ts).

const { lookup, read, notFound, redirect } = vi.hoisted(() => ({
  lookup: vi.fn(),
  read: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error('notFound')
  }),
  redirect: vi.fn(),
}))
vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('next/headers', () => ({ headers: async () => new Headers() }))
vi.mock('next/navigation', () => ({ notFound, redirect }))
vi.mock('@/app/(frontend)/site-data', () => ({ loadSlugLookup: lookup }))
vi.mock('@/app/(frontend)/[slug]/slug-source', () => ({
  publishedSource: { checklist: read, checklistDetails: read, guide: read },
}))
vi.mock('@/lib/checklists/published', () => ({ loadChecklist: read }))
vi.mock('@/app/(frontend)/[slug]/slug-page', () => ({
  loadQuestGuide: read,
  questGuideHasShots: () => false,
  QuestGuideView: () => null,
  titled: async (_slug: string, data: object) => data,
}))
vi.mock('@/app/(frontend)/vista-previa/[slug]/preview-data', () => ({
  previewSource: {},
  previewUser: async () => null,
}))
vi.mock('@/lib/members/flags', () => ({ membersEnabled: () => true }))
vi.mock('@/lib/members/viewer', () => ({ getViewer: async () => ({ signedIn: false }) }))
vi.mock('@/lib/members/route', () => ({
  memberRoute: (_request: Request, _deps: unknown, _rules: unknown, run: () => Promise<Response>) =>
    run(),
}))

const steps = await import('@/app/(frontend)/api/pasos/[slug]/[stepId]/route')
const items = await import('@/app/(frontend)/api/objetos/[slug]/route')
const regions = await import('@/app/(frontend)/api/regiones/[slug]/route')
const compact = await import('@/app/(frontend)/compacto/[slug]/page')

const request = (path: string) => new Request(`https://torrentearcano.com${path}`)
const status = async (response: Promise<Response>) => (await response).status

/** Lo que contesta cada ruta para `slug`: su estado, o 404 si la página llama a notFound(). */
const ROUTES: [string, (slug: string) => Promise<number>][] = [
  [
    '/api/pasos/<slug>/<paso>',
    (slug) =>
      status(
        steps.GET(request(`/api/pasos/${slug}/id-1`), {
          params: Promise.resolve({ slug, stepId: 'id-1' }),
        }),
      ),
  ],
  [
    '/api/objetos/<slug>',
    (slug) =>
      status(items.GET(request(`/api/objetos/${slug}`), { params: Promise.resolve({ slug }) })),
  ],
  [
    '/api/regiones/<slug>',
    (slug) =>
      status(regions.GET(request(`/api/regiones/${slug}`), { params: Promise.resolve({ slug }) })),
  ],
  [
    '/compacto/<slug>',
    async (slug) => {
      const params = Promise.resolve({ slug })
      await compact.generateMetadata({ params })
      await expect(compact.default({ params })).rejects.toThrow('notFound')
      return 404
    },
  ],
]

beforeEach(() => {
  clearSlugSnapshot()
  lookup.mockReset().mockResolvedValue({ pages: ['lista-ocre'], redirects: [] })
  read.mockReset().mockResolvedValue(null)
})

describe.each(ROUTES)('%s', (_route, get) => {
  it('un slug inventado es un 404 sin leer ningún documento', async () => {
    expect(await get('no-existe')).toBe(404)
    expect(read).not.toHaveBeenCalled()
  })

  it('el de una página se lee', async () => {
    await get('lista-ocre')
    expect(read.mock.calls[0]?.[0]).toBe('lista-ocre')
  })

  it('si la lista de direcciones no se puede leer, pregunta por el documento', async () => {
    lookup.mockRejectedValue(new Error('sin base'))
    await get('lista-ocre')
    expect(read).toHaveBeenCalled()
  })
})

it('muchas direcciones inventadas leen la lista una sola vez', async () => {
  for (const slug of ['uno', 'dos', 'tres']) await ROUTES[1]![1](slug)
  expect(lookup).toHaveBeenCalledTimes(1)
})
