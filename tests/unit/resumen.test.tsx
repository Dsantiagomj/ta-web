import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { Resumen, type SummaryArt } from '@/components/members/resumen/Resumen'
import type { MemberSummary } from '@/lib/members/summary'

// «Resumen», la primera pestaña de /cuenta: sus tarjetas, sus candados y adónde llevan. Lo que dice
// cada fila, en resumen-rows.test.ts.
const { redirect, requireMember } = vi.hoisted(() => ({
  redirect: vi.fn((to: string) => {
    throw new Error(`REDIRECT ${to}`)
  }),
  requireMember: vi.fn(),
}))
const { readMemberSummary, readPlaces, captureException } = vi.hoisted(() => ({
  readMemberSummary: vi.fn(),
  readPlaces: vi.fn(),
  captureException: vi.fn(),
}))
vi.mock('next/navigation', () => ({ redirect, notFound: vi.fn(), unstable_rethrow: vi.fn() }))
vi.mock('next/headers', () => ({ headers: async () => new Headers() }))
vi.mock('@/lib/members/require-member', () => ({
  requireMember,
  currentViewer: async () => ({ signedIn: true, memberId: 'm', premium: true }),
}))
vi.mock('@/app/(frontend)/site-data', () => ({ loadChecklists: vi.fn(async () => []) }))
vi.mock('@/lib/members/summary', async (original) => ({
  ...(await original<typeof import('@/lib/members/summary')>()),
  readMemberSummary,
}))
vi.mock('@/lib/members/viewer', () => ({ memberDb: async () => ({}) }))
vi.mock('@/lib/board/places-cache', () => ({ readPlaces }))
vi.mock('@/lib/trades/souls-cache', () => ({ readTradeSoulViews: async () => null }))
vi.mock('@sentry/nextjs', () => ({ captureException }))
beforeEach(() => vi.clearAllMocks())

const NOW = Date.parse('2027-01-15T12:00:00.000Z')
const EMPTY: MemberSummary = {
  board: { posts: [], replies: [], added: [] },
  trades: { trades: [], news: [] },
  groups: [],
  guides: [],
}
const lin = { id: 'p-lin', name: 'Lin', breed: null, head: null, level: null }
const kiwi = { ...lin, id: 'p-kiwi', name: 'Kiwi' }
const ACTIVE = {
  board: {
    posts: [
      {
        id: 'post-1',
        target: { kind: 'dungeon', ref: '104', name: 'Rey Nidas' },
        author: kiwi,
        joined: [lin],
        waiting: [],
        state: 'open',
        missing: 2,
        expiresAt: '2027-01-17T12:00:00.000Z',
        mine: false,
      },
    ],
    replies: [],
    added: [],
  },
  trades: { trades: [], news: [] },
  groups: [
    {
      id: 'g',
      checklist: { slug: 'dofus-silvestre', name: 'Dofus Silvestre' },
      others: ['Kiwi'],
      step: 48,
    },
  ],
  guides: [
    {
      id: 5,
      slug: 'el-cazador-cazado',
      title: 'El cazador cazado',
      updated: true,
      updatedAt: '2027-01-14T12:00:00.000Z',
      changeNote: null,
    },
  ],
} as unknown as MemberSummary
const image = { src: '/media/nidas.webp', width: 128, height: 128 }
const ART: SummaryArt = {
  targets: new Map([['dungeon:104', image]]),
  souls: new Map(),
  checklists: new Map(),
}
const html = (summary: MemberSummary, premium: boolean) =>
  renderToStaticMarkup(
    <Resumen summary={summary} art={ART} premium={premium} profiles={['p-lin']} now={NOW} />,
  )
/** El texto y los enlaces de cada tarjeta, por su título. */
const cards = (markup: string) =>
  Object.fromEntries(
    markup
      .split('<section')
      .slice(1)
      .map((card) => [
        /<h2[^>]*>([^<]*)/.exec(card)![1],
        {
          text: card.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' '),
          links: [...card.matchAll(/href="([^"]*)"/g)].map((match) =>
            match[1]!.replaceAll('&amp;', '&'),
          ),
        },
      ]),
  )

describe('Resumen', () => {
  it('sin actividad, cada tarjeta dice por dónde empezar', () => {
    const found = cards(html(EMPTY, true))
    expect(Object.keys(found)).toEqual([
      'Pendiente de ti',
      'Tablero',
      'Intercambio de almas',
      'Grupos',
      'Guías guardadas',
    ])
    expect(found['Pendiente de ti']!.text).toContain('Todo al día.')
    expect(found['Pendiente de ti']!.links).toEqual([])
    expect(found['Tablero']!.links).toEqual(['/tablero'])
    expect(found['Intercambio de almas']!.links).toEqual(['/intercambios'])
    expect(found['Grupos']!.links).toEqual(['/checklists'])
    expect(found['Guías guardadas']!.links).toEqual(['/guias-dofus'])
  })

  it('con actividad, enlaza a lo suyo y a su página, y con Premium no hay candados', () => {
    const markup = html(ACTIVE, true)
    const found = cards(markup)
    expect(markup).not.toContain('/premium')
    expect(found['Tablero']!.links).toEqual(['/tablero', '/tablero?ver=mios&anuncio=post-1'])
    expect(found['Tablero']!.text).toContain('Vas en el grupo de Kiwi')
    expect(found['Grupos']!.links).toEqual(['/checklists', '/dofus-silvestre'])
    expect(found['Guías guardadas']!.links).toEqual(['/guardadas', '/el-cazador-cazado'])
    expect(found['Pendiente de ti']!.links).toEqual(['/el-cazador-cazado'])
  })

  it('sin Premium, los candados van con lo que ya tiene; sin nada, solo el de las guías', () => {
    const locked = (summary: MemberSummary) =>
      Object.entries(cards(html(summary, false))).flatMap(([title, { links }]) =>
        links.includes('/premium') ? [title] : [],
      )
    expect(locked({ ...ACTIVE, guides: [] })).toEqual(['Tablero', 'Grupos', 'Guías guardadas'])
    expect(locked(EMPTY)).toEqual(['Guías guardadas'])
  })

  it('con el tablero y los intercambios apagados, sus tarjetas no están', () => {
    expect(Object.keys(cards(html({ ...EMPTY, board: null, trades: null }, true)))).toEqual([
      'Pendiente de ti',
      'Grupos',
      'Guías guardadas',
    ])
  })

  it('cada fila lleva la imagen del juego de lo suyo, o el icono de las misiones', () => {
    const markup = html(ACTIVE, true)
    expect(markup).toContain('src="/media/nidas.webp"')
    expect(markup).toContain('src="/img/game/mision.webp"')
  })
})

describe('/cuenta', () => {
  const open = async (params: { error?: string | string[] }) => {
    const { default: page } = await import('@/app/(frontend)/cuenta/(pestanas)/page')
    return page({ searchParams: Promise.resolve(params) })
  }

  it('el error de vincular una cuenta sigue a Perfil, que lo explica', async () => {
    await expect(open({ error: 'email_doesn’t_match' })).rejects.toThrow(
      `REDIRECT /cuenta/perfil?${new URLSearchParams({ error: 'email_doesn’t_match' })}`,
    )
    expect(requireMember).not.toHaveBeenCalled()
  }, 60_000)

  it('si no se pueden leer las imágenes, se ve igual con el icono y se avisa', async () => {
    const failure = new Error('sin destinos')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    requireMember.mockResolvedValue({ profiles: [] })
    readMemberSummary.mockResolvedValue(ACTIVE)
    readPlaces.mockRejectedValue(failure)
    const page = renderToStaticMarkup(await open({}))
    expect(page).toContain('Rey Nidas')
    expect(captureException).toHaveBeenCalledWith(failure, { tags: { area: 'resumen' } })
  })

  it('sin sesión, vuelve aquí después de entrar', async () => {
    requireMember.mockRejectedValue(new Error('REDIRECT /entrar'))
    await expect(open({})).rejects.toThrow('REDIRECT /entrar')
    expect(requireMember).toHaveBeenCalledWith('/cuenta')
  }, 60_000)
})
