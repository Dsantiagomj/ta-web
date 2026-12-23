// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'

import { mayBeMember, requestThread, threadUrl } from '@/components/game/comments/thread'
import type { Me } from '@/lib/site/me'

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
  const EXPIRED = 'Expires=Thu, 01 Jan 1970 00:00:00 GMT'
  afterEach(() => {
    document.cookie = `ta-member=; Path=/; ${EXPIRED}`
  })

  it('lo que diga la sesión de la página', async () => {
    document.cookie = 'ta-member=1; Path=/'
    expect(await mayBeMember(async () => ({ signedIn: true }) as Me)).toBe(true)
    expect(await mayBeMember(async () => ({ signedIn: false }))).toBe(false)
  })

  it('sin nada que indique una sesión, no: se lee el público', async () => {
    expect(await mayBeMember(async () => null)).toBe(false)
  })

  // Un fallo suelto no puede dejar a un miembro en el hilo público (404 en la beta) hasta que
  // recargue: se prueba con el suyo, que responde 401 a quien no ha entrado.
  it('si /api/me falla con el indicio puesto, puede serlo', async () => {
    document.cookie = 'ta-member=1; Path=/'
    expect(await mayBeMember(async () => null)).toBe(true)
  })
})
