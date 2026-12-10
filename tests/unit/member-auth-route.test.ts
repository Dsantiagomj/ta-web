import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Si Better Auth no arranca (falta BETTER_AUTH_SECRET en producción, la base no responde) o su
// handler falla, /api/auth responde un 500 que tampoco se guarda en caché, y el error llega a
// Sentry.
const getMemberAuth = vi.fn()
const captureException = vi.fn()
const captureMessage = vi.fn()

vi.mock('@/lib/members/auth', () => ({ getMemberAuth: () => getMemberAuth() }))
vi.mock('@sentry/nextjs', () => ({
  captureException: (error: unknown) => captureException(error),
  captureMessage: (...args: unknown[]) => captureMessage(...args),
}))

const previous = process.env.MEMBERS_ENABLED

beforeEach(() => {
  process.env.MEMBERS_ENABLED = '1'
  getMemberAuth.mockReset()
  captureException.mockReset()
  captureMessage.mockReset()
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

describe('/api/auth y la IP del visitante', () => {
  const env = { EDGE_SECRET: process.env.EDGE_SECRET, NODE_ENV: process.env.NODE_ENV }
  afterEach(() => {
    for (const [key, value] of Object.entries(env)) {
      if (value === undefined) delete (process.env as Record<string, string | undefined>)[key]
      else (process.env as Record<string, string | undefined>)[key] = value
    }
  })

  it('Better Auth recibe cf-connecting-ip solo si Cloudflare trae el secreto', async () => {
    process.env.EDGE_SECRET = 's'.repeat(32)
    const seen: Request[] = []
    getMemberAuth.mockResolvedValue({
      handler: (incoming: Request) => {
        seen.push(incoming)
        return Promise.resolve(new Response('{}'))
      },
    })
    const { GET } = await import('@/app/(frontend)/api/auth/[...all]/route')
    const headers = { 'cf-connecting-ip': '203.0.113.7', 'x-real-ip': '198.51.100.9' }

    await GET(new Request(request(), { headers: { ...headers, 'x-ta-edge': 's'.repeat(32) } }))
    await GET(new Request(request(), { headers }))

    expect(seen.map((incoming) => incoming.headers.get('cf-connecting-ip'))).toEqual([
      '203.0.113.7',
      '198.51.100.9',
    ])
    expect(seen.every((incoming) => !incoming.headers.has('x-ta-edge'))).toBe(true)
  })

  it('si llega cf-connecting-ip sin el secreto, avisa a Sentry una sola vez por proceso', async () => {
    // Con la regla de Cloudflare ausente o con otro valor, todas las visitas comparten unas
    // pocas IP de Cloudflare y sus límites: tiene que verse, sin llenar Sentry.
    process.env.EDGE_SECRET = 's'.repeat(32)
    getMemberAuth.mockResolvedValue({ handler: () => Promise.resolve(new Response('{}')) })
    vi.resetModules()
    const { GET } = await import('@/app/(frontend)/api/auth/[...all]/route')
    const proxied = { 'cf-connecting-ip': '203.0.113.7', 'x-real-ip': '172.68.0.1' }

    await GET(new Request(request(), { headers: { ...proxied, 'x-ta-edge': 's'.repeat(32) } }))
    expect(captureMessage).not.toHaveBeenCalled()
    await GET(new Request(request(), { headers: proxied }))
    await GET(new Request(request(), { headers: { ...proxied, 'x-ta-edge': 'otro' } }))

    expect(captureMessage).toHaveBeenCalledTimes(1)
    expect(captureMessage).toHaveBeenCalledWith(expect.stringMatching(/x-ta-edge/), 'warning')
    expect(JSON.stringify(captureMessage.mock.calls)).not.toContain('203.0.113.7')
  })

  it('en producción sin EDGE_SECRET responde 500 sin caché y avisa a Sentry', async () => {
    delete process.env.EDGE_SECRET
    ;(process.env as Record<string, string | undefined>).NODE_ENV = 'production'
    const handler = vi.fn()
    getMemberAuth.mockResolvedValue({ handler })
    const { GET } = await import('@/app/(frontend)/api/auth/[...all]/route')

    const response = await GET(request())

    expect(response.status).toBe(500)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(handler).not.toHaveBeenCalled()
    expect(captureException).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringMatching(/EDGE_SECRET/) }),
    )
  })
})
