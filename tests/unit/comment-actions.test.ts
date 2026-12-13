import { beforeEach, describe, expect, it, vi } from 'vitest'

// Las acciones de servidor de «Comentarios» (CMT-4). Cualquiera puede lanzarlas con un POST:
// el usuario sale de la cookie de Payload en cada llamada y `moderation` exige el permiso.
// Aquí, con la guarda real: sin usuario del panel (una sesión de miembro no lo es) o con un
// editor sin el permiso, no se toca la base; con un administrador, sí.

const state = vi.hoisted(() => ({
  user: null as unknown,
  db: { touched: 0 },
}))

vi.mock('next/headers', () => ({
  headers: async () => new Headers({ cookie: 'ta-session=de-un-miembro' }),
}))
vi.mock('payload', () => ({
  getPayload: async () => ({
    auth: async () => ({ user: state.user }),
    db: {
      // Cualquier consulta cuenta como tocar la base.
      drizzle: new Proxy(
        {},
        {
          get: () => {
            state.db.touched += 1
            throw new Error('la base no debía tocarse')
          },
        },
      ),
    },
  }),
}))
vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn() }))

const { blockMemberAction, moderateCommentAction, unblockMemberAction } =
  await import('@/components/admin/comments/actions')

const COMMENT = '0b9d3c55-8d1f-4a8e-9b2e-3c1f0e7a9d11'

beforeEach(() => {
  state.user = null
  state.db.touched = 0
})

describe('acciones de moderar comentarios', () => {
  it('sin usuario del panel, como con una sesión de miembro, se niegan sin tocar la base', async () => {
    expect(await moderateCommentAction({ commentId: COMMENT, action: 'delete' })).toEqual({
      ok: false,
      error: 'forbidden',
    })
    expect(await blockMemberAction({ memberId: 'm1' })).toEqual({ ok: false, error: 'forbidden' })
    expect(await unblockMemberAction({ memberId: 'm1' })).toEqual({ ok: false, error: 'forbidden' })
    expect(state.db.touched).toBe(0)
  })

  it('un editor sin el permiso tampoco puede', async () => {
    state.user = { id: 2, role: 'editor', moderateComments: false }
    expect(await moderateCommentAction({ commentId: COMMENT, action: 'hide' })).toEqual({
      ok: false,
      error: 'forbidden',
    })
    expect(await blockMemberAction({ memberId: 'm1' })).toEqual({ ok: false, error: 'forbidden' })
    expect(await unblockMemberAction({ memberId: 'm1' })).toEqual({ ok: false, error: 'forbidden' })
    expect(state.db.touched).toBe(0)
  })

  it('un administrador pasa la guarda y llega a la base', async () => {
    state.user = { id: 1, role: 'admin' }
    expect(await moderateCommentAction({ commentId: COMMENT, action: 'hide' })).toEqual({
      ok: false,
      error: 'unexpected',
    })
    expect(state.db.touched).toBeGreaterThan(0)
    state.db.touched = 0
    expect(await unblockMemberAction({ memberId: 'm1' })).toEqual({
      ok: false,
      error: 'unexpected',
    })
    expect(state.db.touched).toBeGreaterThan(0)
  })
})
