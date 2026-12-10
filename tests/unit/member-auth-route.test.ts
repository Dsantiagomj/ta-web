import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Si Better Auth no arranca (falta BETTER_AUTH_SECRET en producción, la base no responde) o su
// handler falla, /api/auth responde un 500 que tampoco se guarda en caché, y el error llega a
// Sentry.
const getMemberAuth = vi.fn()
const captureException = vi.fn()

vi.mock('@/lib/members/auth', () => ({ getMemberAuth: () => getMemberAuth() }))
vi.mock('@sentry/nextjs', () => ({ captureException: (error: unknown) => captureException(error) }))

const previous = process.env.MEMBERS_ENABLED

beforeEach(() => {
  process.env.MEMBERS_ENABLED = '1'
  getMemberAuth.mockReset()
  captureException.mockReset()
})

afterEach(() => {
  if (previous === undefined) delete process.env.MEMBERS_ENABLED
  else process.env.MEMBERS_ENABLED = previous
})

const request = () => new Request('http://localhost:3000/api/auth/get-session')

describe('/api/auth cuando algo falla', () => {
  it('si Better Auth no arranca, responde 500 con private, no-store y avisa a Sentry', async () => {
    const error = new Error('BETTER_AUTH_SECRET falta')
    getMemberAuth.mockRejectedValue(error)
    const { GET } = await import('@/app/(frontend)/api/auth/[...all]/route')

    const response = await GET(request())

    expect(response.status).toBe(500)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(captureException).toHaveBeenCalledWith(error)
  })

  it('si el handler falla, igual', async () => {
    const error = new Error('la base no responde')
    getMemberAuth.mockResolvedValue({ handler: () => Promise.reject(error) })
    const { POST } = await import('@/app/(frontend)/api/auth/[...all]/route')

    const response = await POST(
      new Request('http://localhost:3000/api/auth/sign-out', { method: 'POST' }),
    )

    expect(response.status).toBe(500)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(captureException).toHaveBeenCalledWith(error)
  })
})
