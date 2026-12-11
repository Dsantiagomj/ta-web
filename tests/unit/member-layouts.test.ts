import { beforeEach, describe, expect, it, vi } from 'vitest'

const { notFound } = vi.hoisted(() => ({
  notFound: vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND')
  }),
}))
vi.mock('next/navigation', () => ({ notFound, usePathname: () => '/cuenta' }))

const original = { ...process.env }
beforeEach(() => {
  process.env = { ...original }
  notFound.mockClear()
})

describe.each([
  ['entrar', () => import('@/app/(frontend)/entrar/layout')],
  ['cuenta', () => import('@/app/(frontend)/cuenta/layout')],
])('layout de /%s', (_name, load) => {
  it('es dinámica y no se indexa', async () => {
    const mod = await load()
    expect(mod.dynamic).toBe('force-dynamic')
    expect(mod.metadata.robots).toEqual({ index: false, follow: false })
  })

  it('responde 404 con las cuentas apagadas', async () => {
    delete process.env.MEMBERS_ENABLED
    const mod = await load()
    expect(() => mod.default({ children: null })).toThrow('NEXT_NOT_FOUND')
    expect(notFound).toHaveBeenCalled()
  })

  it('pinta con las cuentas encendidas', async () => {
    process.env.MEMBERS_ENABLED = '1'
    const mod = await load()
    expect(() => mod.default({ children: null })).not.toThrow()
    expect(notFound).not.toHaveBeenCalled()
  })
})
