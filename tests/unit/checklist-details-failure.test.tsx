// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { SlugSource } from '@/app/(frontend)/[slug]/slug-source'
import type { ChecklistDetails } from '@/lib/checklists/details'
import type { ChecklistData } from '@/lib/checklists/page'
import type { Checklist } from '@/payload-types'

// Leer los detalles de una checklist (quién da cada misión y dónde) puede fallar sin que falle lo
// demás: la página enseña su lista igual, y el paso, el aviso de siempre con «Reintentar».

const { captureException, retrySoon, source } = vi.hoisted(() => ({
  captureException: vi.fn(),
  retrySoon: vi.fn(),
  source: { checklist: vi.fn(), checklistDetails: vi.fn() },
}))
vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('@sentry/nextjs', () => ({ captureException, captureMessage: vi.fn() }))
vi.mock('next/cache', () => ({
  unstable_cache: (read: () => unknown, _key: string[], options: { revalidate?: number }) => () => {
    retrySoon(options.revalidate)
    return read()
  },
}))
// Lo que hace React en una petición: cada función, una vez por argumentos. Aquí, por prueba.
const memos = vi.hoisted(() => new Set<Map<string, unknown>>())
vi.mock('react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react')>()),
  cache: (read: (...args: unknown[]) => unknown) => {
    const seen = new Map<string, unknown>()
    memos.add(seen)
    return (...args: unknown[]) => {
      const key = JSON.stringify(args)
      if (!seen.has(key)) seen.set(key, read(...args))
      return seen.get(key)
    }
  },
}))
vi.mock('@/app/(frontend)/site-data', () => ({
  loadLiveSlug: async () => () => false,
  loadSiteSettings: async () => ({ name: 'Torrente Arcano', socials: {} }),
  loadTitleLinks: async () => new Map(),
}))
vi.mock('@/app/(frontend)/[slug]/slug-source', () => ({
  publishedSource: {
    ...source,
    guide: async () => null,
    achievement: async () => null,
    dofus: async () => null,
    sitePage: async () => null,
  },
}))

import * as itemsPage from '@/app/(frontend)/[slug]/objetos/page'
import * as stepPage from '@/app/(frontend)/[slug]/paso/[n]/page'
import { SlugContent } from '@/app/(frontend)/[slug]/slug-page'
import { publishedSource } from '@/app/(frontend)/[slug]/slug-source'

const step = (n: number) => ({
  stepId: `id-${n}`,
  legacyNumber: null,
  segments: [{ kind: 'plain', text: `Texto del paso ${n}.` }],
  achievements: [],
  quests: [
    { kind: 'mandatory', quest: { id: n, dofusId: n * 10, name: `Misión ${n}`, levelMin: 1 } },
  ],
  needs: [
    {
      kind: 'item',
      quantity: 2,
      item: { id: n, dofusId: n + 500, name: `Objeto ${n}`, image: null },
    },
  ],
  bosses: [],
  figure: {},
})
const checklist = {
  checklist: {
    id: 9,
    slug: 'checklist-x',
    name: 'Checklist X',
    state: 'published',
    _status: 'published',
    steps: [1, 2, 3].map(step),
    updatedAt: '2026-12-01T00:00:00.000Z',
    createdAt: '2026-12-01T00:00:00.000Z',
  } as unknown as Checklist,
  questGuides: {},
  achievementPages: {},
  mentions: {},
  stopQuests: {},
  names: { monsters: {}, items: {} },
  torreLevels: {},
  questGraph: {},
  checklists: [],
  siteUrl: 'https://torrentearcano.com',
  preview: false,
} as unknown as ChecklistData
const details: ChecklistDetails = { q: { 10: ['Oto', 1, 1, []], 20: ['Oto', 2, 2, []] } }

const render = async () => {
  document.body.innerHTML = renderToStaticMarkup(
    await SlugContent({
      slug: 'checklist-x',
      source: publishedSource as SlugSource,
      missing: () => {
        throw new Error('no hay página')
      },
    }),
  )
}
const q = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)
const params = Promise.resolve({ slug: 'checklist-x', n: '2' })

beforeEach(() => {
  for (const seen of memos) seen.clear()
  vi.clearAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  source.checklist.mockResolvedValue(checklist)
  source.checklistDetails.mockResolvedValue(details)
})

describe('la página de una checklist sin sus detalles', () => {
  const failure = new Error('la base no respondió')

  it('con detalles lleva el primer paso, y nada pide otra copia', async () => {
    await render()
    expect(q('article#paso-1')?.hasAttribute('data-open')).toBe(true)
    expect(q('.ck-row[data-n="1"]')?.id).toBe('')
    expect(q('[data-ck-placeholder]')?.hasAttribute('data-open')).toBe(false)
    expect(retrySoon).not.toHaveBeenCalled()
    expect(captureException).not.toHaveBeenCalled()
  })

  it('si no se pueden leer, la lista es la misma y el hueco del paso lo pide la isla', async () => {
    await render()
    const texts = () => [...document.querySelectorAll('.ck-row')].map((row) => row.textContent)
    const list = texts()
    for (const seen of memos) seen.clear()
    source.checklistDetails.mockRejectedValue(failure)
    await render()

    expect(texts()).toEqual(list)
    expect(list).toHaveLength(3)
    expect(q('article.ck-step')).toBeNull()
    expect(q('[data-ck-placeholder]')?.hasAttribute('data-open')).toBe(true)
    // #paso-1 no se queda sin destino.
    expect(q('.ck-row[data-n="1"]')?.id).toBe('paso-1')
  })

  it('el fallo llega a Sentry y esa página se vuelve a generar enseguida, no en un día', async () => {
    source.checklistDetails.mockRejectedValue(failure)
    await render()
    expect(captureException).toHaveBeenCalledExactlyOnceWith(failure, expect.anything())
    expect(retrySoon).toHaveBeenCalledExactlyOnceWith(60)
  })
})

describe('la página de un paso', () => {
  it('lee sus datos una vez, aunque los pidan los metadatos y la página', async () => {
    const metadata = await stepPage.generateMetadata({ params })
    document.body.innerHTML = renderToStaticMarkup(await stepPage.default({ params }))
    expect(metadata.title).toContain('Checklist X')
    expect(q('article#paso-2')).not.toBeNull()
    expect(source.checklist).toHaveBeenCalledOnce()
    expect(source.checklistDetails).toHaveBeenCalledOnce()
  })

  it('la de Objetos, también', async () => {
    await itemsPage.generateMetadata({ params })
    document.body.innerHTML = renderToStaticMarkup(await itemsPage.default({ params }))
    expect(q('[data-ck-totals], .ck-slots')).not.toBeNull()
    expect(source.checklist).toHaveBeenCalledOnce()
  })

  it('sin los detalles lo dice, con «Reintentar» y el resto de la página', async () => {
    source.checklistDetails.mockRejectedValue(new Error('la base no respondió'))
    expect((await stepPage.generateMetadata({ params })).title).toContain('Checklist X')
    document.body.innerHTML = renderToStaticMarkup(await stepPage.default({ params }))
    expect(q('h1')?.textContent).toBe('Checklist X')
    expect(q('[role="alert"]')?.textContent).toBe(
      'No se pudo cargar el paso 2. Revisa tu conexión y reinténtalo.',
    )
    const retry = [...document.querySelectorAll('a')].find((a) => a.textContent === 'Reintentar')
    expect(retry?.getAttribute('href')).toBe('/checklist-x/paso/2')
    expect(captureException).toHaveBeenCalledOnce()
  })
})
