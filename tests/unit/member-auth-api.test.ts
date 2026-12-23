import { afterEach, describe, expect, it, vi } from 'vitest'

import { authGet, authPost, messageFor } from '@/lib/members/client/auth-api'
import { authStrings } from '@/lib/members/client/auth-strings'

afterEach(() => vi.unstubAllGlobals())

function stubFetch(status: number, body: unknown) {
  const fetchMock = vi.fn(
    async () =>
      new Response(body === undefined ? null : JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json' },
      }),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('messageFor', () => {
  it.each([
    ['INVALID_EMAIL_OR_PASSWORD', 200, authStrings.invalidCredentials],
    ['EMAIL_NOT_VERIFIED', 403, authStrings.emailNotVerified],
    ['PASSWORD_TOO_SHORT', 400, authStrings.passwordTooShort],
    ['PASSWORD_COMPROMISED', 400, authStrings.passwordPwned],
    ['USER_ALREADY_EXISTS', 422, authStrings.userExists],
    ['USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL', 422, authStrings.userExists],
    ['VERIFICATION_FAILED', 403, authStrings.captchaFailed],
    ['MISSING_RESPONSE', 400, authStrings.captchaFailed],
    ['ALGO_RARO', 429, authStrings.rateLimited],
    ['ALGO_RARO', 500, authStrings.generic],
    [undefined, 0, authStrings.generic],
  ] as const)('%s con estado %s', (code, status, expected) => {
    expect(messageFor(code, status)).toBe(expected)
  })
})

describe('authPost y authGet', () => {
  it('manda JSON con la misma cookie y devuelve los datos', async () => {
    const fetchMock = stubFetch(200, { ok: true })
    const result = await authPost('/sign-in/email', { email: 'a@b.co' })
    expect(result).toEqual({ ok: true, data: { ok: true } })
    expect(fetchMock).toHaveBeenCalledWith('/api/auth/sign-in/email', {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { 'content-type': 'application/json' },
      body: '{"email":"a@b.co"}',
    })
  })

  it('traduce el código de error de Better Auth', async () => {
    stubFetch(401, { code: 'INVALID_EMAIL_OR_PASSWORD', message: 'Invalid email or password' })
    expect(await authPost('/sign-in/email', {})).toEqual({
      ok: false,
      status: 401,
      code: 'INVALID_EMAIL_OR_PASSWORD',
      message: authStrings.invalidCredentials,
    })
  })

  it('un 429 sin cuerpo es «demasiados intentos»', async () => {
    stubFetch(429, undefined)
    const result = await authGet('/get-session')
    expect(result).toMatchObject({ ok: false, status: 429, message: authStrings.rateLimited })
  })

  it('un fallo de red es un error genérico, no una excepción', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('network')
    })
    expect(await authPost('/sign-out', {})).toEqual({
      ok: false,
      status: 0,
      code: undefined,
      message: authStrings.generic,
    })
  })

  it('GET no manda cuerpo', async () => {
    const fetchMock = stubFetch(200, null)
    await authGet('/get-session')
    expect(fetchMock).toHaveBeenCalledWith('/api/auth/get-session', {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
    })
  })
})
