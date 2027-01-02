// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// La vista «Cuentas de la web» (ENT-2), con la plantilla de Payload y la lista
// sustituidas. Lo que importa aquí: un editor no consulta ni ve miembros, y lo que se
// pinta sale de los textos del panel.

const template = vi.hoisted(() => ({ props: {} as Record<string, unknown> }))
const data = vi.hoisted(() => ({ listMembers: vi.fn(), waitingPayments: vi.fn() }))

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
vi.mock('@/lib/members/member-list', () => ({ listMembers: data.listMembers }))
vi.mock('@/lib/support/panel', () => ({ waitingPayments: data.waitingPayments }))
vi.mock('@/components/admin/members/actions', () => ({
  assignPaymentAction: 'assign-action',
  grantPremiumAction: 'grant-action',
  revokePremiumAction: 'revoke-action',
  blockAccountAction: 'block-action',
  unblockAccountAction: 'unblock-action',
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

const END = new Date('2027-01-15T04:59:59.999Z')

const right = (change = {}) => ({
  id: 'e1',
  source: 'manual',
  plan: 'beta',
  status: 'active',
  currentPeriodEnd: END,
  active: true,
  ...change,
})

const account = (change = {}) => ({
  id: 'm1',
  name: 'Ana',
  email: 'ana@example.com',
  createdAt: new Date('2026-12-18T15:00:00Z'),
  lastSeenAt: new Date('2026-12-22T15:00:00Z'),
  providers: ['credential', 'google'],
  characters: 2,
  blocked: false,
  premium: true,
  premiumUntil: END,
  entitlements: [right()],
  ...change,
})

const answer = (members: unknown[] = [], change = {}) => ({
  totals: { all: 352, premium: 8, free: 344, blocked: 1 },
  matches: members.length,
  page: 1,
  pages: 1,
  members,
  ...change,
})

async function render(searchParams: Record<string, string> = {}) {
  document.body.innerHTML = renderToStaticMarkup(await MembersView(props({ searchParams })))
  return document.body
}
const words = (node: Element | null) => node?.textContent?.replace(/\s+/g, ' ').trim()
const fields = (form: Element) =>
  Object.fromEntries(
    [...form.querySelectorAll('input[type=hidden]')].map((input) => [
      input.getAttribute('name'),
      input.getAttribute('value'),
    ]),
  )

beforeEach(() => {
  data.listMembers.mockReset()
  data.listMembers.mockResolvedValue(answer())
  data.waitingPayments.mockReset()
  data.waitingPayments.mockResolvedValue([])
})

describe('MembersView', () => {
  it('sin sesión del panel, manda al inicio de sesión', async () => {
    await expect(MembersView(props({ user: null }))).rejects.toThrow(
      'redirect:/admin/login?redirect=/admin/miembros',
    )
  })

  it('un editor ve que no es para él y no consulta ninguna cuenta', async () => {
    const html = renderToStaticMarkup(
      await MembersView(
        props({ user: { id: 2, role: 'editor' }, searchParams: { q: 'ana@example.com' } }),
      ),
    )
    expect(html).toContain('Esta página es solo para administradores.')
    expect(html).not.toContain('ana@example.com')
    expect(html).not.toContain('<form')
    expect(data.listMembers).not.toHaveBeenCalled()
  })

  it('sin buscar nada pide todas las cuentas y las enseña con su Premium', async () => {
    data.listMembers.mockResolvedValue(
      answer([
        account(),
        account({ id: 'm2', name: 'Bea', premiumUntil: null, entitlements: [right({ id: 'e2' })] }),
        account({ id: 'm3', name: 'Caro', premium: false, premiumUntil: null, entitlements: [] }),
        account({
          id: 'm4',
          name: 'Dani',
          premium: false,
          premiumUntil: null,
          entitlements: [right({ active: false })],
          blocked: true,
        }),
      ]),
    )
    const page = await render()
    expect(data.listMembers).toHaveBeenCalledWith(
      'db',
      { id: 1, role: 'admin' },
      { query: '', filter: 'all', sort: 'newest', page: 1 },
    )
    expect([...page.querySelectorAll('summary')].map(words)).toEqual([
      'Anaana@example.comPremiumhasta el 14 de enero de 2027',
      'Beaana@example.comPremiumsin fecha de fin',
      'Caroana@example.comSin Premium',
      'Daniana@example.comBloqueadaPremium terminado',
    ])
    expect(words(page.querySelector('dl'))).toBe(
      'Cuenta creada18 de diciembre de 2026Última visita22 de diciembre de 2026' +
        'Entra conCorreo y clave, GooglePersonajes2',
    )
    expect(template.props.viewType).toBe('members')
  })

  it('los filtros llevan su total, dicen cuál está puesto y conservan la búsqueda y el orden', async () => {
    const page = await render({ q: 'ana', ver: 'premium', orden: 'vence', pag: '2' })
    expect(data.listMembers).toHaveBeenCalledWith('db', expect.anything(), {
      query: 'ana',
      filter: 'premium',
      sort: 'premiumEnd',
      page: 2,
    })
    const links = [...page.querySelectorAll('nav[aria-label="Qué cuentas ver"] a')]
    expect(links.map(words)).toEqual([
      'Todas 352',
      'Con Premium 8',
      'Sin Premium 344',
      'Bloqueadas 1',
    ])
    expect(links.map((link) => link.getAttribute('aria-current'))).toEqual([
      null,
      'page',
      null,
      null,
    ])
    // Cambiar de filtro vuelve a la primera página.
    expect(links[2]!.getAttribute('href')).toBe('/admin/miembros?q=ana&ver=sin-premium&orden=vence')
    expect(fields(page.querySelector('form[role=search]')!)).toEqual({ ver: 'premium' })
  })

  it('un filtro, un orden o una página que no existen valen como los de siempre', async () => {
    await render({ ver: 'x', orden: 'constructor', pag: '-3' })
    expect(data.listMembers).toHaveBeenCalledWith('db', expect.anything(), {
      query: '',
      filter: 'all',
      sort: 'newest',
      page: 1,
    })
  })

  it('con varias páginas enlaza la anterior y la siguiente', async () => {
    data.listMembers.mockResolvedValue(answer([account()], { matches: 120, page: 2, pages: 3 }))
    const page = await render({ q: 'a', pag: '2' })
    const nav = page.querySelector('nav[aria-label="Páginas de cuentas"]')!
    expect(words(nav)).toContain('Página 2 de 3')
    expect([...nav.querySelectorAll('a')].map((link) => link.getAttribute('href'))).toEqual([
      '/admin/miembros?q=a',
      '/admin/miembros?q=a&pag=3',
    ])
  })

  it('cada acción lleva la cuenta y vuelve a la misma lista con la cuenta abierta', async () => {
    data.listMembers.mockResolvedValue(
      answer([account(), account({ id: 'm2', blocked: true })], { page: 2, pages: 2 }),
    )
    const page = await render({ q: 'ana', pag: '2', cuenta: 'm2' })
    const [one, two] = page.querySelectorAll('details')
    expect([one!.open, two!.open]).toEqual([false, true])
    const back = { q: 'ana', pag: '2', cuenta: 'm1' }
    expect([...one!.querySelectorAll('form')].map((form) => [form.action, fields(form)])).toEqual([
      [expect.stringContaining('revoke-action'), { ...back, entitlementId: 'e1' }],
      [expect.stringContaining('grant-action'), { ...back, memberId: 'm1' }],
      [expect.stringMatching(/(^|\/)block-action$/), { ...back, memberId: 'm1' }],
    ])
    expect(two!.innerHTML).toContain('unblock-action')
    expect(two!.innerHTML).toContain('Desbloquear cuenta')
  })

  it('cada Premium dice de dónde viene y su fecha; se quita uno vigente, manual o de un apoyo', async () => {
    data.listMembers.mockResolvedValue(
      answer([
        account({
          entitlements: [
            right({ id: 'e1', plan: 'navidad-2026' }),
            right({ id: 'e2', active: false }),
            right({ id: 'e3', status: 'revoked', active: false }),
            right({ id: 'e4', source: 'kofi', plan: 'apoyo' }),
            right({ id: 'e6', source: 'paddle', plan: 'mensual' }),
          ],
        }),
      ]),
    )
    const page = await render()
    const rows = [...page.querySelectorAll('.ta-accounts__rights li')]
    expect(rows.map((row) => words(row.querySelector('span')))).toEqual([
      'Manual (regalo de Navidad): Vigente, hasta el 14 de enero de 2027',
      'Manual (dado desde el panel): Terminado, acabó el 14 de enero de 2027',
      'Manual (dado desde el panel): Revocado, iba hasta el 14 de enero de 2027',
      'Ko-fi (por su apoyo): Vigente, hasta el 14 de enero de 2027',
      'Paddle (mensual): Vigente, hasta el 14 de enero de 2027',
    ])
    expect(rows.map((row) => row.querySelectorAll('button').length)).toEqual([1, 0, 0, 1, 0])
  })

  it('los apoyos sin cuenta salen arriba, con un formulario para darlos', async () => {
    data.waitingPayments.mockResolvedValue([
      {
        id: 'p1',
        source: 'kofi',
        ref: 'pago-1',
        name: 'Ana',
        amountCents: 550,
        currency: 'GBP',
        paidAt: new Date('2027-01-05T15:00:00Z'),
      },
      {
        id: 'p2',
        source: 'kofi',
        ref: 'pago-2',
        name: null,
        amountCents: null,
        currency: null,
        paidAt: new Date('2027-01-06T15:00:00Z'),
      },
      {
        id: 'p3',
        source: 'kofi',
        ref: 'pago-3',
        name: 'Eva',
        amountCents: 1000,
        currency: 'EUR',
        paidAt: new Date('2027-01-07T15:00:00Z'),
      },
    ])
    const page = await render({ q: 'ana' })
    const waiting = page.querySelector('.ta-accounts__waiting')!
    expect(words(waiting.querySelector('summary'))).toBe('Apoyos sin cuenta 3')
    const [one, two, three] = waiting.querySelectorAll('li')
    expect(words(one!.querySelector('span'))).toBe(
      'Ana, Ko-fi, GBP 5,50, del 5 de enero de 2027Pago pago-1',
    )
    expect(words(two!.querySelector('span'))).toBe(
      'Sin nombre, Ko-fi, del 6 de enero de 2027Pago pago-2',
    )
    const form = one!.querySelector('form')!
    expect(form.action).toContain('assign-action')
    expect(fields(form)).toEqual({ q: 'ana', paymentId: 'p1' })
    expect(form.querySelector<HTMLInputElement>('input[name=email]')!.required).toBe(true)
    // En euros el tiempo lo dice el importe; en otra moneda lo elige quien lo da.
    const times = [...form.querySelectorAll<HTMLOptionElement>('select[name=days] option')]
    expect(times.map(({ value }) => value)).toEqual(['30', '90', '180', '365'])
    expect(words(form.querySelector('button'))).toBe('Dar ese tiempo')
    expect(three!.querySelector('select')).toBeNull()
    expect(words(three!.querySelector('button'))).toBe('Dar 90 días')
  })

  it('sin apoyos esperando no hay nada que enseñar', async () => {
    expect((await render()).querySelector('.ta-accounts__waiting')).toBeNull()
  })

  it('sin resultados lo dice, y un aviso desconocido de la dirección no se pinta', async () => {
    const page = await render({ q: 'nadie', notice: '<script>x</script>' })
    expect(page.textContent).toContain('No hay ninguna cuenta con eso.')
    expect(page.innerHTML).not.toContain('x</script>')
  })

  it('un aviso conocido sí se pinta', async () => {
    const page = await render({ notice: 'granted' })
    expect(words(page.querySelector('[role=status]'))).toBe('Listo: ya tiene Premium.')
  })
})
