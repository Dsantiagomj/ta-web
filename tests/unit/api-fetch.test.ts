import { afterEach, describe, expect, it, vi } from 'vitest'

import { apiFetch } from '@/lib/site/api-fetch'

// SA-42. Lo que comparten las llamadas de las islas a la API: la sesión, sin caché, JSON y que
// nunca lanza. Los mensajes de cada sitio se prueban en cada sitio.

const answer = (response: Response | Error) => {
  const fetch = vi.fn(async (_url: string, _init?: RequestInit) => {
    if (response instanceof Error) throw response
    return response
  })
  vi.stubGlobal('fetch', fetch)
  return fetch
}
afterEach(() => vi.unstubAllGlobals())

describe('apiFetch', () => {
  it('una lectura va con la sesión y sin caché, sin cuerpo ni cabeceras', async () => {
    const fetch = answer(Response.json({ a: 1 }))
    expect(await apiFetch('/api/x')).toEqual({ ok: true, status: 200, data: { a: 1 } })
    expect(fetch).toHaveBeenCalledWith('/api/x', { credentials: 'same-origin', cache: 'no-store' })
  })

  it('lo que se envía va en JSON, con lo demás que pida quien llama', async () => {
    const fetch = answer(Response.json({}))
    await apiFetch('/api/x', {
      method: 'PUT',
      json: { a: 1 },
      keepalive: true,
      headers: { b: '2' },
    })
    expect(fetch.mock.calls[0]![1]).toEqual({
      method: 'PUT',
      credentials: 'same-origin',
      cache: 'no-store',
      keepalive: true,
      headers: { 'content-type': 'application/json', b: '2' },
      body: '{"a":1}',
    })
  })

  it('un cuerpo que no es JSON pasa tal cual, con su tipo', async () => {
    const fetch = answer(new Response(null, { status: 204 }))
    const body = new Blob(['x'])
    await apiFetch('/api/x', { method: 'POST', body, headers: { 'content-type': 'image/png' } })
    expect(fetch.mock.calls[0]![1]).toMatchObject({
      body,
      headers: { 'content-type': 'image/png' },
    })
  })

  it('un error trae su estado y su cuerpo', async () => {
    answer(Response.json({ error: 'premium_required' }, { status: 403 }))
    expect(await apiFetch('/api/x')).toEqual({
      ok: false,
      status: 403,
      data: { error: 'premium_required' },
    })
  })

  it.each([
    ['sin cuerpo (204)', new Response(null, { status: 204 }), true, 204],
    ['con un cuerpo que no es JSON', new Response('<html>', { status: 502 }), false, 502],
    ['sin red', new TypeError('Failed to fetch'), false, 0],
  ])('%s no lanza', async (_name, response, ok, status) => {
    answer(response)
    expect(await apiFetch('/api/x')).toEqual({ ok, status, data: null })
  })
})
