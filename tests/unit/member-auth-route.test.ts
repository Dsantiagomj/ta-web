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

describe('/api/auth y el indicio de sesión (SA-12)', () => {
  const answer = async (setCookie?: string) => {
    const headers = new Headers(setCookie ? { 'set-cookie': setCookie } : undefined)
    getMemberAuth.mockResolvedValue({
      handler: () => Promise.resolve(new Response('{}', { headers })),
    })
    const { GET } = await import('@/app/(frontend)/api/auth/[...all]/route')
    const response = await GET(request())
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    return response.headers.getSetCookie()
  }

  it('lo añade a la respuesta que abre una sesión y lo quita en la que la cierra', async () => {
    const open = 'ta-session=tok.firma; Max-Age=2592000; Path=/; HttpOnly; SameSite=Lax'
    expect(await answer(open)).toEqual([
      open,
      'ta-member=1; Path=/; Max-Age=31536000; SameSite=Lax',
    ])
    const closed = 'ta-session=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax'
    expect(await answer(closed)).toEqual([closed, 'ta-member=; Path=/; Max-Age=0; SameSite=Lax'])
    expect(await answer()).toEqual([])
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

describe('/api/auth y el tamaño del cuerpo', () => {
  const capture = () => {
    const seen: { method: string; body: string; ip: string | null }[] = []
    getMemberAuth.mockResolvedValue({
      handler: async (incoming: Request) => {
        seen.push({
          method: incoming.method,
          body: await incoming.text(),
          ip: incoming.headers.get('cf-connecting-ip'),
        })
        return new Response('{}')
      },
    })
    return seen
  }

  const post = (body: BodyInit, headers: Record<string, string> = {}) =>
    new Request('http://localhost:3000/api/auth/sign-in/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body,
      // @ts-expect-error: undici pide duplex para un cuerpo en stream
      duplex: 'half',
    })

  const stream = (bytes: number) =>
    new ReadableStream<Uint8Array>({
      start(controller) {
        for (let sent = 0; sent < bytes; sent += 1024) controller.enqueue(new Uint8Array(1024))
        controller.close()
      },
    })

  it('un cuerpo normal llega entero a Better Auth, con la IP de siempre', async () => {
    const seen = capture()
    const { POST } = await import('@/app/(frontend)/api/auth/[...all]/route')
    const body = JSON.stringify({ email: 'torre@example.com', password: 'una clave larga' })

    const response = await POST(post(body, { 'x-real-ip': '198.51.100.9' }))

    expect(response.status).toBe(200)
    expect(seen).toEqual([{ method: 'POST', body, ip: '198.51.100.9' }])
  })

  it('un cuerpo de más de 8 KB responde 413 sin caché y sin llegar a Better Auth', async () => {
    const seen = capture()
    const { POST } = await import('@/app/(frontend)/api/auth/[...all]/route')

    const response = await POST(post('x'.repeat(9 * 1024)))

    expect(response.status).toBe(413)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(seen).toEqual([])
  })

  it('basta con el Content-Length declarado: no se lee el cuerpo', async () => {
    const seen = capture()
    const { POST } = await import('@/app/(frontend)/api/auth/[...all]/route')

    const response = await POST(post('{}', { 'content-length': String(1024 * 1024) }))

    expect(response.status).toBe(413)
    expect(seen).toEqual([])
  })

  it('sin Content-Length (por partes), corta al pasar de 8 KB', async () => {
    const seen = capture()
    const { POST } = await import('@/app/(frontend)/api/auth/[...all]/route')

    const response = await POST(post(stream(64 * 1024)))

    expect(response.status).toBe(413)
    expect(seen).toEqual([])
  })

  it('justo 8 KB pasa', async () => {
    const seen = capture()
    const { POST } = await import('@/app/(frontend)/api/auth/[...all]/route')

    const response = await POST(post('x'.repeat(8 * 1024)))

    expect(response.status).toBe(200)
    expect(seen[0]?.body).toHaveLength(8 * 1024)
  })

  it('un POST sin cuerpo (cerrar sesión) llega sin cuerpo ni Content-Type nuevo', async () => {
    const seen: { body: ReadableStream | null; type: string | null }[] = []
    getMemberAuth.mockResolvedValue({
      handler: (incoming: Request) => {
        seen.push({ body: incoming.body, type: incoming.headers.get('content-type') })
        return Promise.resolve(new Response('{}'))
      },
    })
    const { POST } = await import('@/app/(frontend)/api/auth/[...all]/route')

    const response = await POST(
      new Request('http://localhost:3000/api/auth/sign-out', { method: 'POST' }),
    )

    expect(response.status).toBe(200)
    expect(seen).toEqual([{ body: null, type: null }])
  })

  it.each([
    ['vacío (así entrega Next el de cerrar sesión)', ''],
    ['sin tipo', '{}'],
  ])('un cuerpo %s llega sin un Content-Type que el navegador no mandó', async (_, sent) => {
    const seen: { body: string; type: string | null }[] = []
    getMemberAuth.mockResolvedValue({
      handler: async (incoming: Request) => {
        seen.push({ body: await incoming.text(), type: incoming.headers.get('content-type') })
        return new Response('{}')
      },
    })
    const { POST } = await import('@/app/(frontend)/api/auth/[...all]/route')
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        if (sent) controller.enqueue(new TextEncoder().encode(sent))
        controller.close()
      },
    })

    const response = await POST(
      new Request('http://localhost:3000/api/auth/sign-out', {
        method: 'POST',
        body,
        duplex: 'half',
      } as RequestInit),
    )

    expect(response.status).toBe(200)
    expect(seen).toEqual([{ body: sent, type: null }])
  })

  it('si leer el cuerpo falla (el cliente corta), 500 sin caché y aviso a Sentry', async () => {
    const seen = capture()
    const { POST } = await import('@/app/(frontend)/api/auth/[...all]/route')
    const broken = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.error(new Error('conexión cortada'))
      },
    })

    const response = await POST(post(broken))

    expect(response.status).toBe(500)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(captureException).toHaveBeenCalled()
    expect(seen).toEqual([])
  })

  it('un GET no lee cuerpo: sigue igual', async () => {
    const seen = capture()
    const { GET } = await import('@/app/(frontend)/api/auth/[...all]/route')

    const response = await GET(request())

    expect(response.status).toBe(200)
    expect(seen).toEqual([{ method: 'GET', body: '', ip: null }])
  })

  it('apagadas las cuentas, 404 antes de leer nada', async () => {
    delete process.env.MEMBERS_ENABLED
    const seen = capture()
    const { POST } = await import('@/app/(frontend)/api/auth/[...all]/route')

    const response = await POST(post('x'.repeat(9 * 1024)))

    expect(response.status).toBe(404)
    expect(seen).toEqual([])
  })
})
