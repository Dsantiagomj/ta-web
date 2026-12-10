// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// La vista «Premium de la beta» (ENT-2), con la plantilla de Payload y las búsquedas
// sustituidas. Lo que importa aquí: un editor no consulta ni ve miembros, y lo que se
// pinta sale de los textos del panel.

const template = vi.hoisted(() => ({ props: {} as Record<string, unknown> }))
const grants = vi.hoisted(() => ({ searchMembers: vi.fn() }))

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
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`)
  },
}))
vi.mock('@/lib/members/grants', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/members/grants')>()),
  searchMembers: grants.searchMembers,
}))
vi.mock('@/components/admin/members/actions', () => ({
  grantPremiumAction: 'grant-action',
  revokePremiumAction: 'revoke-action',
}))

const { MembersView } = await import('@/components/admin/members/MembersView')

function props({
  user = { id: 1, role: 'admin' } as unknown,
  searchParams = {} as Record<string, string>,
} = {}) {
  const req = {
    user,
    i18n: { language: 'es', fallbackLanguage: 'es' },
    payload: { config: { routes: { admin: '/admin' } }, db: { drizzle: 'db' } },
  }
  return {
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
  } as never
}

beforeEach(() => {
  grants.searchMembers.mockReset()
  grants.searchMembers.mockResolvedValue([])
})

describe('MembersView', () => {
  it('sin sesión del panel, manda al inicio de sesión', async () => {
    await expect(MembersView(props({ user: null }))).rejects.toThrow(
      'redirect:/admin/login?redirect=/admin/miembros',
    )
  })

  it('un editor ve que no es para él y no consulta ningún miembro', async () => {
    const html = renderToStaticMarkup(
      await MembersView(
        props({ user: { id: 2, role: 'editor' }, searchParams: { q: 'ana@example.com' } }),
      ),
    )
    expect(html).toContain('Esta página es solo para administradores.')
    expect(html).not.toContain('ana@example.com')
    expect(html).not.toContain('<form')
    expect(grants.searchMembers).not.toHaveBeenCalled()
  })

  it('un administrador ve el buscador y, con texto, busca con su usuario', async () => {
    grants.searchMembers.mockResolvedValue([
      {
        id: 'm1',
        name: 'Ana',
        email: 'ana@example.com',
        premium: true,
        entitlements: [
          {
            id: '5b0a9a3e-2b0c-4a43-9c52-0d2a1a3b0c11',
            source: 'manual',
            plan: 'beta',
            status: 'active',
            currentPeriodEnd: new Date('2027-01-15T04:59:59.999Z'),
            active: true,
          },
        ],
      },
    ])
    const view = props({ searchParams: { q: 'ana' } })
    const html = renderToStaticMarkup(await MembersView(view))
    expect(grants.searchMembers).toHaveBeenCalledWith(
      'db',
      { id: 1, role: 'admin' },
      { query: 'ana' },
    )
    expect(html).toContain('Ana')
    expect(html).toContain('ana@example.com')
    expect(html).toContain('Premium')
    expect(html).toContain('Quitar Premium')
    expect(html).toContain('Dar Premium')
    expect(template.props.viewType).toBe('members')
  })

  it('un Premium quitado dice hasta cuándo iba, y la lista no lleva el título «Su Premium»', async () => {
    const end = new Date('2027-01-15T04:59:59.999Z')
    grants.searchMembers.mockResolvedValue([
      {
        id: 'm1',
        name: 'Ana',
        email: 'ana@example.com',
        premium: true,
        entitlements: [
          {
            id: 'e1',
            source: 'manual',
            plan: 'beta',
            status: 'active',
            currentPeriodEnd: end,
            active: true,
          },
          {
            id: 'e2',
            source: 'manual',
            plan: 'beta',
            status: 'revoked',
            currentPeriodEnd: end,
            active: false,
          },
        ],
      },
    ])
    const html = renderToStaticMarkup(await MembersView(props({ searchParams: { q: 'ana' } })))
    expect(html).not.toContain('Su Premium')
    expect(html).toMatch(/Vigente, hasta el /)
    expect(html).toMatch(/Revocado, iba hasta el /)
    expect(html).not.toMatch(/Revocado, hasta el /)
  })

  it('sin resultados lo dice, y un aviso desconocido de la dirección no se pinta', async () => {
    const html = renderToStaticMarkup(
      await MembersView(props({ searchParams: { q: 'nadie', notice: '<script>x</script>' } })),
    )
    expect(html).toContain('No hay ningún miembro con eso.')
    expect(html).not.toContain('<script>')
  })

  it('un aviso conocido sí se pinta', async () => {
    const html = renderToStaticMarkup(
      await MembersView(props({ searchParams: { notice: 'granted' } })),
    )
    expect(html).toContain('Listo: ya tiene Premium.')
  })
})
