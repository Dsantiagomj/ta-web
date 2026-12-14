import { afterEach, describe, expect, it, vi } from 'vitest'

import { postAuth, startSocial, verifiedCallback } from '@/components/members/entrar/entrar-api'
import { authStrings } from '@/lib/members/client/auth-strings'

// UX-3: el cliente mínimo de /api/auth de las pantallas de /entrar. Nunca lanza, lleva el token
// de Turnstile en la cabecera que Better Auth lee y dice los errores con las palabras del sitio.
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

afterEach(() => vi.unstubAllGlobals())

describe('postAuth', () => {
  it('manda JSON con el token de Turnstile en x-captcha-response', async () => {
    const fetch = vi.fn(async () => json({ ok: true }))
    vi.stubGlobal('fetch', fetch)
    const result = await postAuth('/sign-up/email', { email: 'a@b.co' }, 'token-1')
    expect(result).toEqual({ ok: true, data: { ok: true } })
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/auth/sign-up/email')
    expect(init.method).toBe('POST')
    expect(init.headers).toMatchObject({
      'content-type': 'application/json',
      'x-captcha-response': 'token-1',
    })
    expect(JSON.parse(String(init.body))).toEqual({ email: 'a@b.co' })
  })

  it('sin token no pone la cabecera', async () => {
    const fetch = vi.fn(async () => json({}))
    vi.stubGlobal('fetch', fetch)
    await postAuth('/sign-in/email', {})
    const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(init.headers).not.toHaveProperty('x-captcha-response')
  })

  it.each([
    ['TERMS_NOT_ACCEPTED', 400, authStrings.termsNotAccepted],
    ['SIGN_UP_CLOSED', 403, authStrings.signUpClosed],
    ['DEVICE_SIGN_UP_LIMIT', 403, authStrings.deviceLimit],
    ['MEMBER_BLOCKED', 403, authStrings.memberBlocked],
    ['INVALID_EMAIL_OR_PASSWORD', 401, authStrings.invalidCredentials],
    ['EMAIL_NOT_VERIFIED', 403, authStrings.emailNotVerified],
    ['PASSWORD_COMPROMISED', 400, authStrings.passwordPwned],
    ['INVALID_TOKEN', 400, authStrings.invalidToken],
    ['MISSING_RESPONSE', 400, authStrings.captchaFailed],
    [undefined, 429, authStrings.rateLimited],
    ['ALGO_NUEVO', 500, authStrings.generic],
  ])('el código %s (%i) se dice con su texto', async (code, status, message) => {
    vi.stubGlobal('fetch', async () => json(code ? { code } : {}, status))
    expect(await postAuth('/x', {})).toEqual({ ok: false, status, code, message })
  })

  it('sin red o con una respuesta que no es JSON devuelve el error genérico, sin lanzar', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('network')
    })
    expect(await postAuth('/x', {})).toMatchObject({
      ok: false,
      status: 0,
      message: authStrings.generic,
    })
    vi.stubGlobal('fetch', async () => new Response('<html>', { status: 502 }))
    expect(await postAuth('/x', {})).toMatchObject({
      ok: false,
      status: 502,
      message: authStrings.generic,
    })
  })
})

describe('verifiedCallback', () => {
  it('vuelve a /entrar con el destino ya validado', () => {
    expect(verifiedCallback('/cuenta/perfil')).toBe('/entrar?verificado=1&next=%2Fcuenta%2Fperfil')
    expect(verifiedCallback('//otro.example')).toBe('/entrar?verificado=1&next=%2Fcuenta')
  })
})

describe('startSocial', () => {
  it('pide la URL del proveedor con la ruta de vuelta validada y va a ella', async () => {
    const fetch = vi.fn(async () =>
      json({ url: 'https://accounts.google.com/auth', redirect: true }),
    )
    const assign = vi.fn()
    vi.stubGlobal('fetch', fetch)
    vi.stubGlobal('window', { location: { assign } })
    expect(await startSocial('google', '/premium')).toBeUndefined()
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/auth/sign-in/social')
    expect(JSON.parse(String(init.body))).toEqual({
      provider: 'google',
      callbackURL: '/premium',
      newUserCallbackURL: '/cuenta/bienvenida?next=%2Fpremium&alta=google',
      errorCallbackURL: '/entrar?next=%2Fpremium',
    })
    expect(assign).toHaveBeenCalledWith('https://accounts.google.com/auth')
  })

  it('una ruta de otro sitio cae en /cuenta; sin URL o con error devuelve el texto y no navega', async () => {
    const assign = vi.fn()
    vi.stubGlobal('window', { location: { assign } })
    const fetch = vi.fn(async () => json({}))
    vi.stubGlobal('fetch', fetch)
    expect(await startSocial('discord', 'https://otro.example')).toBe(authStrings.generic)
    expect(
      JSON.parse(String((fetch.mock.calls[0] as unknown as [string, RequestInit])[1].body)),
    ).toMatchObject({
      callbackURL: '/cuenta',
    })
    vi.stubGlobal('fetch', async () => json({ code: 'X' }, 500))
    expect(await startSocial('discord', '/cuenta')).toBe(authStrings.generic)
    expect(assign).not.toHaveBeenCalled()
  })
})
