import { describe, expect, it } from 'vitest'

import { mayBeMember, requestThread, threadUrl } from '@/components/game/comments/thread'

// Qué respuesta pide la isla (SA-13): el hilo público, que guarda la CDN, o el del miembro.

describe('threadUrl', () => {
  it('cada lector, su dirección', () => {
    expect(threadUrl(7, false)).toBe('/api/comentarios?guide=7')
    expect(threadUrl(7, true)).toBe('/api/comentarios/miembro?guide=7')
    expect(threadUrl(7, false, '1_a b')).toBe('/api/comentarios?guide=7&before=1_a%20b')
  })
})

describe('requestThread', () => {
  const answers = (statuses: Record<string, number>) => {
    const asked: string[] = []
    const get = async (url: string) => {
      asked.push(url)
      return { status: statuses[url] ?? 200 }
    }
    return { asked, get }
  }

  it('sin sesión solo pide el público', async () => {
    const { asked, get } = answers({})
    expect(await requestThread(7, false, get)).toEqual({ member: false, response: { status: 200 } })
    expect(asked).toEqual(['/api/comentarios?guide=7'])
  })

  it('con sesión solo pide el suyo', async () => {
    const { asked, get } = answers({})
    expect(await requestThread(7, true, get)).toEqual({ member: true, response: { status: 200 } })
    expect(asked).toEqual(['/api/comentarios/miembro?guide=7'])
  })

  it('si la sesión ya no vale (401), lee el público, también en la página siguiente', async () => {
    const { asked, get } = answers({ '/api/comentarios/miembro?guide=7&before=c': 401 })
    expect(await requestThread(7, true, get, 'c')).toEqual({
      member: false,
      response: { status: 200 },
    })
    expect(asked).toEqual([
      '/api/comentarios/miembro?guide=7&before=c',
      '/api/comentarios?guide=7&before=c',
    ])
  })

  it('otro fallo del suyo se dice: el público no sabría quién mira', async () => {
    const { asked, get } = answers({ '/api/comentarios/miembro?guide=7': 500 })
    expect(await requestThread(7, true, get)).toEqual({ member: true, response: { status: 500 } })
    expect(asked).toHaveLength(1)
  })
})

describe('mayBeMember', () => {
  const me =
    (body: unknown, ok = true) =>
    async () =>
      ({ ok, json: async () => body }) as Response
  const offline = async () => {
    throw new Error('offline')
  }

  it('lo que diga /api/me', async () => {
    expect(await mayBeMember(me({ signedIn: true }))).toBe(true)
    expect(await mayBeMember(me({ signedIn: false }))).toBe(false)
  })

  // Un fallo suelto no puede dejar a un miembro en el hilo público (404 en la beta) hasta que
  // recargue: se prueba con el suyo, que responde 401 a quien no ha entrado.
  it('si /api/me falla, puede serlo', async () => {
    expect(await mayBeMember(me(null, false))).toBe(true)
    expect(await mayBeMember(offline)).toBe(true)
  })
})
