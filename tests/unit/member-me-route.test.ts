import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// AUTH-10. /api/me dice a la cabecera quién mira. Nunca se guarda en una caché (lleva datos
// del miembro), con las cuentas apagadas responde 404 sin tocar la base, y si la sesión o la
// base fallan responde 500 sin caché y el error llega a Sentry.
const getAccount = vi.fn()
const captureException = vi.fn()

vi.mock('@/lib/members/account', () => ({
  getAccount: (headers: Headers) => getAccount(headers),
}))
vi.mock('@sentry/nextjs', () => ({ captureException: (error: unknown) => captureException(error) }))

const previous = process.env.MEMBERS_ENABLED

beforeEach(() => {
  process.env.MEMBERS_ENABLED = '1'
  getAccount.mockReset()
  captureException.mockReset()
})

afterEach(() => {
  if (previous === undefined) delete process.env.MEMBERS_ENABLED
  else process.env.MEMBERS_ENABLED = previous
})

const request = (cookie?: string) =>
  new Request('http://localhost:3000/api/me', cookie ? { headers: { cookie } } : undefined)

async function call(cookie?: string) {
  const { GET } = await import('@/app/(frontend)/api/me/route')
  return GET(request(cookie))
}

describe('/api/me', () => {
  it('es dinámica: nunca se genera una vez para todos', async () => {
    const route = await import('@/app/(frontend)/api/me/route')
    expect(route.dynamic).toBe('force-dynamic')
  })

  it('con las cuentas apagadas responde 404 sin caché y sin mirar la sesión', async () => {
    delete process.env.MEMBERS_ENABLED

    const response = await call('better-auth.session_token=x')

    expect(response.status).toBe(404)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(getAccount).not.toHaveBeenCalled()
  })

  it('en la beta, un «sin sesión» no quita el indicio a quien trae su cookie de sesión', async () => {
    vi.stubEnv('MEMBERS_BETA', '1')
    getAccount.mockResolvedValue({ signedIn: false })
    const kept = await call('ta-session=x; ta-member=1')
    expect(kept.headers.getSetCookie()).toEqual([])
    vi.unstubAllEnvs()
    process.env.MEMBERS_ENABLED = '1'
    const cleared = await call('ta-session=x; ta-member=1')
    expect(cleared.headers.getSetCookie()).toHaveLength(1)
  })

  it('a quien salió le dice que la sesión se cerró (`ended`), salvo que en la beta no sea seguro', async () => {
    getAccount.mockResolvedValue({ signedIn: false })
    const old = 'ta-session=x; ta-last-method=email'
    expect(await (await call(old)).json()).toEqual({ signedIn: false, ended: true })
    expect(await (await call(`${old}; ta-member=1`)).json()).toEqual({ signedIn: false })
    vi.stubEnv('MEMBERS_BETA', '1')
    const unsure = await call(old)
    vi.unstubAllEnvs()
    expect(await unsure.json()).toEqual({ signedIn: false })
    expect(unsure.headers.getSetCookie()).toEqual([])
  })

  it('sin sesión responde { signedIn: false } sin caché', async () => {
    getAccount.mockResolvedValue({ signedIn: false })

    const response = await call()

    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(response.headers.get('content-type')).toMatch(/application\/json/)
    expect(await response.json()).toEqual({ signedIn: false })
  })

  it('con sesión devuelve la cuenta, leída de las cabeceras de la petición', async () => {
    const account = {
      signedIn: true,
      name: 'Mariana',
      email: 'mariana@ejemplo.test',
      avatar: null,
      premium: true,
      plan: 'premium',
      profiles: [{ id: 'p1', name: 'Mariana', isDefault: true, breedId: null }],
    }
    getAccount.mockResolvedValue(account)

    const response = await call('better-auth.session_token=abc')

    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(await response.json()).toEqual(account)
    const headers = getAccount.mock.calls[0]![0] as Headers
    expect(headers.get('cookie')).toBe('better-auth.session_token=abc')
  })

  it('con sesión renueva el indicio, sin sesión lo quita, y a un visitante no le pone nada', async () => {
    getAccount.mockResolvedValue({ signedIn: true, name: 'Mariana' })
    expect((await call('ta-session=abc')).headers.getSetCookie()).toEqual([
      'ta-member=1; Path=/; Max-Age=31536000; SameSite=Lax',
    ])
    getAccount.mockResolvedValue({ signedIn: false })
    expect((await call('ta-member=1')).headers.getSetCookie()).toEqual([
      'ta-member=; Path=/; Max-Age=0; SameSite=Lax',
    ])
    expect((await call()).headers.getSetCookie()).toEqual([])
  })

  it('si la sesión o la base fallan, responde 500 sin caché y avisa a Sentry', async () => {
    const error = new Error('la base no responde')
    getAccount.mockRejectedValue(error)

    const response = await call('better-auth.session_token=abc')

    expect(response.status).toBe(500)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(captureException).toHaveBeenCalledWith(error)
    // Un fallo no dice que no haya sesión: el indicio se queda como estaba.
    expect(response.headers.getSetCookie()).toEqual([])
  })
})
