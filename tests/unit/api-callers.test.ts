// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'

import { groupsApi } from '@/components/checklist/group-api'
import { removeAvatar, uploadAvatar } from '@/lib/members/client/avatar-api'

// Lo que cada sitio hace con cada respuesta de la API: sus códigos no cambian aunque cambie quien
// hace la llamada (SA-42).

const answer = (respond: () => Response) => {
  const fetch = vi.fn(async (_url: string, _init?: RequestInit) => respond())
  vi.stubGlobal('fetch', fetch)
  return fetch
}
const offline = () => {
  throw new TypeError('Failed to fetch')
}
const json = (body: unknown, status: number) => () => Response.json(body, { status })
const codeOf = (call: Promise<unknown>) =>
  call.then(
    () => null,
    (error: { code?: string }) => error.code,
  )
afterEach(() => vi.unstubAllGlobals())

describe('groupsApi', () => {
  const group = { premium: true, group: null }

  it('crear manda la checklist y el personaje en JSON, con la sesión y sin caché', async () => {
    const fetch = answer(json(group, 200))
    expect(await groupsApi.create(3, 'lin')).toEqual(group)
    const [url, init] = fetch.mock.calls[0]!
    expect(url).toBe('/api/grupos')
    expect(init).toMatchObject({
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { 'content-type': 'application/json' },
      body: '{"checklist":3,"profile":"lin"}',
    })
  })

  it('quitar a alguien no manda cuerpo y acepta un 204', async () => {
    const fetch = answer(() => new Response(null, { status: 204 }))
    await groupsApi.removeMember('g', 'a b')
    const [url, init] = fetch.mock.calls[0]!
    expect(url).toBe('/api/grupos/g/miembros/a%20b')
    expect(init).toMatchObject({ method: 'DELETE' })
    expect(init?.body).toBeUndefined()
  })

  it.each([
    ['sin red', offline, 'network'],
    ['429, diga lo que diga', json({ error: 'x' }, 429), 'rate'],
    ['un código del servidor', json({ error: 'group_full' }, 409), 'group_full'],
    ['un error sin código', () => new Response('<html>', { status: 502 }), 'other'],
    ['una respuesta que no se entiende', json({ raro: 1 }, 200), 'other'],
  ])('%s', async (_name, respond, code) => {
    answer(respond)
    expect(await codeOf(groupsApi.read(3, 'lin'))).toBe(code)
  })

  it('renovar sin enlace en la respuesta es un error', async () => {
    answer(json({}, 200))
    expect(await codeOf(groupsApi.renew('g'))).toBe('other')
  })
})

describe('la imagen de la cuenta', () => {
  const file = new File(['x'], 'a.png', { type: 'image/png' })

  it('manda el archivo tal cual, con su tipo', async () => {
    const fetch = answer(() => new Response(null, { status: 204 }))
    expect(await uploadAvatar(file)).toBeNull()
    const init = fetch.mock.calls[0]![1]!
    expect(init).toMatchObject({ method: 'POST', cache: 'no-store' })
    expect(init.headers).toEqual({ 'content-type': 'image/png' })
    expect(init.body).toBe(file)
  })

  it.each([
    [415, 'unsupported_type'],
    [413, 'too_large'],
    [400, 'invalid_image'],
    [429, 'rate_limited'],
    [401, 'unauthorized'],
    [500, 'generic'],
  ])('con un %i dice %s', async (status, failure) => {
    answer(() => new Response(null, { status }))
    expect(await removeAvatar()).toBe(failure)
  })

  it('sin red dice que no se pudo', async () => {
    answer(offline)
    expect(await removeAvatar()).toBe('generic')
  })
})
