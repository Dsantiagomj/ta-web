import { beforeEach, describe, expect, it, vi } from 'vitest'

// Las acciones de servidor de la vista (ENT-2). Cada una saca el usuario del panel de la
// cookie de la petición y se lo pasa a `grants`, que vuelve a exigir ser administrador.
// Aquí: sin usuario, o con un editor, no se llega a escribir; con un administrador, sí.

const state = vi.hoisted(() => ({
  user: null as unknown,
  grantPremium: vi.fn(),
  revokeEntitlement: vi.fn(),
  blockMember: vi.fn(),
  unblockMember: vi.fn(),
  assignPayment: vi.fn(),
  redirected: '' as string,
}))

vi.mock('next/headers', () => ({ headers: async () => new Headers({ cookie: 'payload-token=x' }) }))
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    state.redirected = to
    throw new Error('NEXT_REDIRECT')
  },
}))
vi.mock('payload', () => ({
  getPayload: async () => ({
    auth: async () => ({ user: state.user }),
    config: { routes: { admin: '/admin' } },
    db: { drizzle: 'db' },
  }),
}))
vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('@/lib/members/grants', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/members/grants')>()),
  grantPremium: state.grantPremium,
  revokeEntitlement: state.revokeEntitlement,
}))

vi.mock('@/lib/support/panel', () => ({ assignPayment: state.assignPayment }))
vi.mock('@/lib/members/device-report', () => ({
  blockMember: state.blockMember,
  unblockMember: state.unblockMember,
}))

const {
  assignPaymentAction,
  blockAccountAction,
  grantPremiumAction,
  revokePremiumAction,
  unblockAccountAction,
} = await import('@/components/admin/members/actions')
const { GrantError } = await import('@/lib/members/grants')

function form(values: Record<string, string>) {
  const data = new FormData()
  for (const [key, value] of Object.entries(values)) data.set(key, value)
  return data
}

async function run(action: (data: FormData) => Promise<void>, data: FormData) {
  state.redirected = ''
  await expect(action(data)).rejects.toThrow('NEXT_REDIRECT')
  return state.redirected
}

beforeEach(() => {
  state.user = { id: 1, role: 'admin' }
  state.grantPremium.mockReset()
  state.revokeEntitlement.mockReset()
  state.blockMember.mockReset()
  state.unblockMember.mockReset()
  state.assignPayment.mockReset()
})

describe('grantPremiumAction', () => {
  it('concede hasta el final de ese día en Colombia y vuelve a la búsqueda', async () => {
    const to = await run(
      grantPremiumAction,
      form({ memberId: 'm1', until: '2027-01-15', q: 'ana' }),
    )
    expect(state.grantPremium).toHaveBeenCalledWith(
      'db',
      { id: 1, role: 'admin' },
      { memberId: 'm1', until: new Date('2027-01-16T04:59:59.999Z') },
    )
    expect(to).toBe('/admin/miembros?q=ana&notice=granted')
  })

  it('un editor o nadie no llega a conceder: lo dice el aviso, no un error', async () => {
    state.grantPremium.mockRejectedValue(new GrantError('forbidden', 'no'))
    state.user = { id: 2, role: 'editor' }
    expect(await run(grantPremiumAction, form({ memberId: 'm1', until: '2027-01-15' }))).toBe(
      '/admin/miembros?notice=forbidden',
    )
    state.user = null
    expect(await run(grantPremiumAction, form({ memberId: 'm1', until: '2027-01-15' }))).toBe(
      '/admin/miembros?notice=forbidden',
    )
  })

  it('un día mal escrito se rechaza sin tocar la base', async () => {
    for (const until of ['', 'mañana', '2027-02-31', '2027-1-5']) {
      expect(await run(grantPremiumAction, form({ memberId: 'm1', until }))).toBe(
        '/admin/miembros?notice=invalid',
      )
    }
    expect(state.grantPremium).not.toHaveBeenCalled()
  })

  it('un error que no es de la concesión sigue subiendo', async () => {
    state.grantPremium.mockRejectedValue(new Error('base caída'))
    await expect(grantPremiumAction(form({ memberId: 'm1', until: '2027-01-15' }))).rejects.toThrow(
      'base caída',
    )
  })
})

describe('assignPaymentAction', () => {
  it('da el apoyo con el usuario del panel, o dice por qué no', async () => {
    const data = { paymentId: 'p1', email: 'ana@example.com', q: 'ana' }
    expect(await run(assignPaymentAction, form(data))).toBe('/admin/miembros?q=ana&notice=granted')
    expect(state.assignPayment).toHaveBeenCalledWith(
      'db',
      { id: 1, role: 'admin' },
      { paymentId: 'p1', email: 'ana@example.com' },
    )
    await run(assignPaymentAction, form({ ...data, days: '90' }))
    expect(state.assignPayment).toHaveBeenLastCalledWith(
      'db',
      { id: 1, role: 'admin' },
      { paymentId: 'p1', email: 'ana@example.com', days: 90 },
    )
    state.assignPayment.mockRejectedValue(new GrantError('not_found', 'x'))
    expect(await run(assignPaymentAction, form(data))).toBe(
      '/admin/miembros?q=ana&notice=not_found',
    )
  })
})

describe('revokePremiumAction', () => {
  it('revoca con el usuario del panel y vuelve a la búsqueda', async () => {
    const to = await run(revokePremiumAction, form({ entitlementId: 'e1', q: 'ana' }))
    expect(state.revokeEntitlement).toHaveBeenCalledWith(
      'db',
      { id: 1, role: 'admin' },
      { entitlementId: 'e1' },
    )
    expect(to).toBe('/admin/miembros?q=ana&notice=revoked')
  })

  it('el aviso del error de grants es el de su código', async () => {
    state.revokeEntitlement.mockRejectedValue(new GrantError('not_manual', 'x'))
    expect(await run(revokePremiumAction, form({ entitlementId: 'e1' }))).toBe(
      '/admin/miembros?notice=not_manual',
    )
  })
})

describe('bloquear y desbloquear una cuenta', () => {
  it('lo pide con el usuario del panel y vuelve a la lista con su aviso', async () => {
    expect(await run(blockAccountAction, form({ memberId: 'm1' }))).toBe(
      '/admin/miembros?notice=blocked',
    )
    expect(state.blockMember).toHaveBeenCalledWith(
      'db',
      { id: 1, role: 'admin' },
      { memberId: 'm1' },
    )
    expect(await run(unblockAccountAction, form({ memberId: 'm1' }))).toBe(
      '/admin/miembros?notice=unblocked',
    )
    expect(state.unblockMember).toHaveBeenCalledOnce()
  })

  it('sin permiso, lo dice el aviso', async () => {
    state.blockMember.mockRejectedValue(new GrantError('forbidden', 'no'))
    expect(await run(blockAccountAction, form({ memberId: 'm1' }))).toBe(
      '/admin/miembros?notice=forbidden',
    )
  })
})

describe('a dónde vuelve', () => {
  it('a la misma lista: búsqueda, filtro, orden, página y la cuenta abierta', async () => {
    const to = await run(
      blockAccountAction,
      form({ memberId: 'm1', q: 'ana', ver: 'premium', orden: 'vence', pag: '3', cuenta: 'm1' }),
    )
    expect(to).toBe('/admin/miembros?q=ana&ver=premium&orden=vence&pag=3&cuenta=m1&notice=blocked')
  })

  it('sin el carácter nulo, que Postgres no admite en un texto', async () => {
    const to = await run(blockAccountAction, form({ memberId: 'm1\0', q: 'a\0na' }))
    expect(state.blockMember).toHaveBeenCalledWith('db', state.user, { memberId: 'm1' })
    expect(to).toBe('/admin/miembros?q=ana&notice=blocked')
  })
})
