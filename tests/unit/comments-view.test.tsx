// @vitest-environment happy-dom
import config from '@payload-config'
import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { Users } from '@/collections/Users'

// La vista «Comentarios» (CMT-4), con la plantilla de Payload y la base sustituidas. Lo que
// importa aquí: quien no modera no consulta nada, la cola sale de los textos del panel y la
// vista y el permiso están registrados.

const template = vi.hoisted(() => ({ props: {} as Record<string, unknown> }))
const captured = vi.hoisted(() => vi.fn())
vi.mock('@sentry/nextjs', () => ({ captureException: captured }))
const moderation = vi.hoisted(() => ({
  queueFor: vi.fn(),
  boardQueueFor: vi.fn(),
  tradeQueueFor: vi.fn(),
  pendingBySection: vi.fn(),
}))

vi.mock('@payloadcms/next/templates', () => ({
  DefaultTemplate: (props: Record<string, unknown> & { children: React.ReactNode }) => {
    template.props = props
    return <div data-template>{props.children}</div>
  },
}))
vi.mock('@payloadcms/ui', () => ({
  Gutter: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <div className={className}>{children}</div>
  ),
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`)
  },
}))
vi.mock('@/components/admin/comments/moderation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/components/admin/comments/moderation')>()),
  ...moderation,
}))
vi.mock('@/components/admin/comments/actions', () => ({
  moderateCommentAction: vi.fn(),
  moderateBoardAction: vi.fn(),
  moderateTradeAction: vi.fn(),
  blockMemberAction: vi.fn(),
}))

const { CommentsView } = await import('@/components/admin/comments/CommentsView')

const NOW = Date.parse('2026-12-12T12:00:00Z')

const row = (patch: Record<string, unknown> = {}) => ({
  id: 'c1',
  memberId: 'm1',
  author: { name: 'Kerrigal', head: '/img/game/cabezas/pandawa-mujer.webp' },
  guideId: 7,
  body: 'Vendo kamas <b>baratos</b>',
  status: 'published',
  hiddenBy: null,
  createdAt: '2026-12-12T09:00:00Z',
  editedAt: null,
  reports: 2,
  reasons: { spam: 2 },
  authorBlocked: false,
  ...patch,
})

function props({
  user = { id: 1, role: 'admin' } as unknown,
  searchParams = {} as Record<string, string>,
  find = vi.fn().mockResolvedValue({ docs: [{ id: 7, title: 'Seis pies bajo tierra' }] }),
} = {}) {
  const req = {
    user,
    i18n: { language: 'es', fallbackLanguage: 'es' },
    payload: { config: { routes: { admin: '/admin' } }, db: { drizzle: 'db' }, find },
  }
  return {
    find,
    view: {
      initPageResult: {
        req,
        locale: { code: 'es' },
        permissions: {},
        visibleEntities: Object.freeze({
          collections: Object.freeze([]),
          globals: Object.freeze([]),
        }),
      },
      params: {},
      searchParams,
    } as never,
  }
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
  moderation.queueFor.mockReset()
  moderation.queueFor.mockResolvedValue([row()])
  moderation.boardQueueFor.mockReset()
  moderation.tradeQueueFor.mockReset()
  moderation.pendingBySection.mockReset()
  captured.mockReset()
  vi.unstubAllEnvs()
  vi.stubEnv('BOARD_ENABLED', '')
  vi.stubEnv('TRADES_ENABLED', '')
})

describe('CommentsView', () => {
  it('sin sesión del panel, manda al inicio de sesión', async () => {
    await expect(CommentsView(props({ user: null }).view)).rejects.toThrow(
      'redirect:/admin/login?redirect=/admin/comentarios',
    )
  })

  it('un editor sin el permiso ve que no es para él y no consulta nada', async () => {
    const { view, find } = props({ user: { id: 2, role: 'editor' } })
    const html = renderToStaticMarkup(await CommentsView(view))
    expect(html).toContain('Esta página es solo para quien modera comentarios.')
    expect(html).not.toContain('<button')
    expect(moderation.queueFor).not.toHaveBeenCalled()
    expect(find).not.toHaveBeenCalled()
  })

  it('un editor con el permiso ve la cola de «Reportados», con los textos del panel', async () => {
    const user = { id: 3, role: 'editor', moderateComments: true }
    const { view, find } = props({ user })
    const html = renderToStaticMarkup(await CommentsView(view))
    expect(moderation.queueFor).toHaveBeenCalledWith('db', user, 'reported', {
      limit: 51,
      offset: 0,
    })
    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'quest-guides',
        where: { id: { in: [7] } },
        select: { title: true },
      }),
    )
    expect(template.props.viewType).toBe('comments')
    expect(html).toContain('Kerrigal')
    expect(html).toContain('Seis pies bajo tierra')
    expect(html).toContain('href="/admin/collections/quest-guides/7"')
    expect(html).toContain('hace 3 horas')
    expect(html).toContain('2 reportes · Spam o publicidad')
    for (const label of ['Ocultar', 'Está bien, dejarlo', 'Borrar', 'Bloquear a Kerrigal']) {
      expect(html).toContain(label)
    }
    // El texto del lector sale como texto, nunca como HTML.
    expect(html).toContain('Vendo kamas &lt;b&gt;baratos&lt;/b&gt;')
    expect(html).not.toContain('<b>baratos</b>')
    for (const tab of ['Reportados', 'Ocultos', 'Todos']) expect(html).toContain(tab)
  })

  it('elige la pestaña de la dirección y una desconocida cae en «Reportados»', async () => {
    await CommentsView(props({ searchParams: { tab: 'hidden' } }).view)
    expect(moderation.queueFor).toHaveBeenLastCalledWith('db', expect.anything(), 'hidden', {
      limit: 51,
      offset: 0,
    })
    await CommentsView(props({ searchParams: { tab: 'raro', page: '3' } }).view)
    expect(moderation.queueFor).toHaveBeenLastCalledWith('db', expect.anything(), 'reported', {
      limit: 51,
      offset: 100,
    })
  })

  it('una página enorme en la dirección no lleva un OFFSET infinito a la base', async () => {
    await CommentsView(props({ searchParams: { page: 'Infinity' } }).view)
    const { offset } = moderation.queueFor.mock.lastCall![3] as { offset: number }
    expect(Number.isSafeInteger(offset)).toBe(true)
    await CommentsView(props({ searchParams: { page: '1e400' } }).view)
    const last = moderation.queueFor.mock.lastCall![3] as { offset: number }
    expect(Number.isSafeInteger(last.offset)).toBe(true)
  })

  it('sin comentarios dice que no hay nada pendiente', async () => {
    moderation.queueFor.mockResolvedValue([])
    const { view, find } = props()
    const html = renderToStaticMarkup(await CommentsView(view))
    expect(html).toContain('Nada pendiente. Buen trabajo.')
    expect(find).not.toHaveBeenCalled()
  })

  it('un comentario sin guía (borrada) no rompe la cola', async () => {
    const { view } = props({ find: vi.fn().mockResolvedValue({ docs: [] }) })
    const html = renderToStaticMarkup(await CommentsView(view))
    expect(html).toContain('Kerrigal')
  })
})

describe('el tablero (C1)', () => {
  const message = {
    kind: 'message',
    id: 'b1',
    postId: 'p1',
    memberId: 'm2',
    author: { name: 'Yugo', head: null },
    target: { name: 'Rey Nidas', server: 'Tal Kasha' },
    body: 'Eres <i>malo</i>',
    createdAt: '2026-12-12T11:00:00Z',
    hiddenBy: null,
    gone: null,
    reports: 1,
    reasons: { offensive: 1 },
    authorBlocked: false,
    around: [
      { id: 'b0', name: 'Lin', body: 'Voy yo', after: false },
      { id: 'b2', name: 'Lin', body: 'Déjalo', after: true },
    ],
  }
  const on = () => {
    vi.stubEnv('MEMBERS_ENABLED', '1')
    vi.stubEnv('BOARD_ENABLED', '1')
    moderation.pendingBySection.mockResolvedValue({ comments: 0, board: 3 })
    moderation.boardQueueFor.mockResolvedValue([message])
  }

  it('apagado, la vista no lo nombra ni con su dirección', async () => {
    vi.stubEnv('MEMBERS_ENABLED', '1')
    const { view } = props({ searchParams: { ver: 'tablero' } })
    const html = renderToStaticMarkup(await CommentsView(view))
    expect(html).not.toMatch(/tablero/i)
    expect(html).toContain('Kerrigal')
    expect(html).toContain('Todos')
    expect(moderation.boardQueueFor).not.toHaveBeenCalled()
    expect(moderation.pendingBySection).not.toHaveBeenCalled()
  })

  it('encendido, los comentarios siguen siendo lo primero, con lo que espera en cada sitio', async () => {
    on()
    const html = renderToStaticMarkup(await CommentsView(props().view))
    expect(html).toContain('Kerrigal')
    expect(html).toContain('href="/admin/comentarios?ver=tablero"')
    expect(html).toContain('3 pendientes')
    expect(html).not.toContain('0 pendientes')
    expect(moderation.boardQueueFor).not.toHaveBeenCalled()
  })

  it('si falla el recuento, la cola sigue sin los números y el fallo queda registrado', async () => {
    on()
    const failure = new Error('sin base')
    moderation.pendingBySection.mockRejectedValue(failure)
    const html = renderToStaticMarkup(await CommentsView(props().view))
    expect(html).toContain('Kerrigal')
    expect(html).toContain('href="/admin/comentarios?ver=tablero"')
    expect(html).not.toContain('pendientes')
    expect(captured).toHaveBeenCalledWith(failure)
  })

  it('su cola: el mensaje entre los de alrededor, sin «Todos» y como texto', async () => {
    on()
    const { view, find } = props({ searchParams: { ver: 'tablero', tab: 'all', page: '2' } })
    const html = renderToStaticMarkup(await CommentsView(view))
    // «Todos» no existe aquí: cae en «Reportados».
    expect(moderation.boardQueueFor).toHaveBeenCalledWith('db', expect.anything(), 'reported', {
      limit: 51,
      offset: 50,
    })
    expect(html).not.toContain('Todos')
    expect(html).toContain('Mensaje en un anuncio para Rey Nidas (Tal Kasha)')
    expect(html).toContain('Eres &lt;i&gt;malo&lt;/i&gt;')
    expect(html.indexOf('Voy yo')).toBeLessThan(html.indexOf('Eres'))
    expect(html.indexOf('Eres')).toBeLessThan(html.indexOf('Déjalo'))
    expect(html).toContain('href="/admin/comentarios?ver=tablero&amp;tab=hidden"')
    expect(find).not.toHaveBeenCalled()
    expect(moderation.queueFor).not.toHaveBeenCalled()
  })

  it('un editor sin el permiso no sabe que existe', async () => {
    on()
    const { view } = props({
      user: { id: 2, role: 'editor' },
      searchParams: { ver: 'tablero' },
    })
    const html = renderToStaticMarkup(await CommentsView(view))
    expect(html).not.toMatch(/tablero/i)
    expect(moderation.boardQueueFor).not.toHaveBeenCalled()
    expect(moderation.pendingBySection).not.toHaveBeenCalled()
  })
})

describe('los intercambios de almas (C2)', () => {
  const base = {
    id: 't1',
    tradeId: 'i1',
    memberId: 'm3',
    author: { name: 'Kiwi', head: null },
    other: 'Lin',
    server: 'Tal Kasha',
    createdAt: '2026-12-12T11:00:00Z',
    hidden: false,
    gone: false,
    reason: 'cheat',
    authorBlocked: false,
    around: [{ id: 'e1', name: 'Kiwi', body: 'Dame <b>la tuya</b>', after: false }],
  }
  const person = { ...base, kind: 'person', body: '' }
  const message = { ...base, id: 't2', kind: 'message', body: 'Feo', reason: 'offensive' }
  const on = (rows: unknown[]) => {
    vi.stubEnv('MEMBERS_ENABLED', '1')
    vi.stubEnv('TRADES_ENABLED', '1')
    moderation.pendingBySection.mockResolvedValue({ comments: 0, board: null, trades: 2 })
    moderation.tradeQueueFor.mockResolvedValue(rows)
  }
  const see = async (searchParams: Record<string, string> = {}, user?: unknown) =>
    renderToStaticMarkup(await CommentsView(props({ searchParams, user }).view))

  it('apagados, la vista no los nombra ni con su dirección', async () => {
    vi.stubEnv('MEMBERS_ENABLED', '1')
    const html = await see({ ver: 'intercambios' })
    expect(html).not.toMatch(/intercambio/i)
    expect(html).toContain('Kerrigal')
    expect(moderation.tradeQueueFor).not.toHaveBeenCalled()
  })

  it('encendidos sin el tablero, su sitio va tras los comentarios y el tablero no se nombra', async () => {
    on([])
    const html = await see()
    expect(html).toContain('href="/admin/comentarios?ver=intercambios"')
    expect(html).toContain('2 pendientes')
    expect(html).not.toMatch(/tablero/i)
    expect(moderation.tradeQueueFor).not.toHaveBeenCalled()
  })

  it('su cola: la persona con lo último que se escribieron, y el mensaje entre los suyos', async () => {
    on([person, message])
    const html = await see({ ver: 'intercambios', tab: 'all' })
    expect(moderation.tradeQueueFor).toHaveBeenCalledWith('db', expect.anything(), 'reported', {
      limit: 51,
      offset: 0,
    })
    expect(html).not.toContain('Todos')
    expect(html).toContain('Persona reportada en un intercambio con Lin (Tal Kasha)')
    expect(html).toContain('1 reporte · Engaña en los cambios')
    expect(html).toContain('Dame &lt;b&gt;la tuya&lt;/b&gt;')
    expect(html).toContain('Mensaje en un intercambio con Lin (Tal Kasha)')
    // Solo el mensaje lleva uno señalado y se puede borrar.
    expect(html.split('Este es el mensaje reportado')).toHaveLength(2)
    expect(html.split('>Borrar<')).toHaveLength(2)
    expect(moderation.queueFor).not.toHaveBeenCalled()
  })

  it('una persona reportada sin que se escribieran nada lo dice', async () => {
    on([{ ...person, around: [] }])
    expect(await see({ ver: 'intercambios' })).toContain('No se escribieron nada.')
  })

  it('un editor sin el permiso no sabe que existen', async () => {
    on([person])
    expect(await see({ ver: 'intercambios' }, { id: 2, role: 'editor' })).not.toMatch(
      /intercambio/i,
    )
    expect(moderation.tradeQueueFor).not.toHaveBeenCalled()
  })
})

describe('registro', () => {
  it('la vista cuelga de /admin/comentarios y el mapa de importaciones la trae', async () => {
    const sanitized = await config
    const views = sanitized.admin.components?.views as Record<string, { path?: string }>
    expect(views.comments?.path).toBe('/comentarios')
    expect(JSON.stringify(views.comments)).toContain('/components/admin/comments/CommentsView')
    const map = readFileSync('src/app/(payload)/admin/importMap.js', 'utf8')
    expect(map).toContain('components/admin/comments/CommentsView')
  })

  it('«Moderar comentarios» es una casilla de la barra lateral que solo cambia un administrador', () => {
    const field = Users.fields.find((f) => 'name' in f && f.name === 'moderateComments') as {
      type: string
      label: string
      defaultValue: unknown
      admin: { position: string; description: () => string }
      access: { create: unknown; update: unknown }
    }
    expect(field).toMatchObject({
      type: 'checkbox',
      label: 'Moderar comentarios',
      defaultValue: false,
      admin: { position: 'sidebar' },
    })
    expect(field.admin.description()).toMatch(/comentarios de las guías/)
    expect(field.access.update).toBeTypeOf('function')
    expect(field.access.create).toBeTypeOf('function')
  })
})
