// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { isMember, requestThread, threadUrl, WAIT_MS } from '@/components/game/comments/thread'
import type { Me } from '@/lib/site/me'

// Qué respuesta pide la isla (SA-13): el hilo público, que guarda la CDN, o el del miembro.

afterEach(() => vi.useRealTimers())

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

  describe('si no se sabe quién mira', () => {
    const OWN = '/api/comentarios/miembro?guide=7'
    const PUBLIC = '/api/comentarios?guide=7'

    it('prueba con el del miembro: si responde, lo es', async () => {
      const { asked, get } = answers({})
      expect(await requestThread(7, null, get)).toEqual({ member: true, response: { status: 200 } })
      expect(asked).toEqual([OWN])
    })

    it('con un 401 ya se sabe que no', async () => {
      const { asked, get } = answers({ [OWN]: 401 })
      const thread = await requestThread(7, null, get)
      expect(thread).toEqual({ member: false, response: { status: 200 } })
      expect(asked).toEqual([OWN, PUBLIC])
    })

    // La copia pública sale de la CDN aunque la web esté caída.
    it.each([500, 0])(
      'si el del miembro falla (%i), lee el público y sigue sin saberse',
      async (status) => {
        const { asked, get } = answers({ [OWN]: status })
        const thread = await requestThread(7, null, get)
        expect(thread).toEqual({ member: null, response: { status: 200 } })
        expect(asked).toEqual([OWN, PUBLIC])
      },
    )

    it('si el del miembro no contesta, lee el público al cumplirse el tope', async () => {
      vi.useFakeTimers()
      const asked: string[] = []
      const get = (url: string) => {
        asked.push(url)
        return url === OWN ? new Promise<never>(() => {}) : Promise.resolve({ status: 200 })
      }
      const thread = requestThread(7, null, get)
      await vi.advanceTimersByTimeAsync(WAIT_MS - 1)
      expect(asked).toEqual([OWN])
      await vi.advanceTimersByTimeAsync(1)
      expect(await thread).toEqual({ member: null, response: { status: 200 } })
      expect(asked).toEqual([OWN, PUBLIC])
    })
  })
})

describe('isMember', () => {
  const EXPIRED = 'Expires=Thu, 01 Jan 1970 00:00:00 GMT'
  const HINT = 'ta-member=1; Path=/'
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    document.cookie = `ta-member=; Path=/; ${EXPIRED}`
  })

  it('lo que diga la sesión de la página, sin dejar ningún temporizador', async () => {
    document.cookie = HINT
    expect(await isMember(async () => ({ signedIn: true }) as Me)).toBe(true)
    expect(await isMember(async () => ({ signedIn: false }))).toBe(false)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('sin nada que indique una sesión, no: se lee el público', async () => {
    expect(await isMember(async () => null)).toBe(false)
  })

  // Un fallo suelto no puede dejar a un miembro en el hilo público (404 en la beta) hasta que
  // recargue.
  it('si /api/me falla con el indicio puesto, no se sabe', async () => {
    document.cookie = HINT
    expect(await isMember(async () => null)).toBeNull()
  })

  it('si /api/me no contesta, no se sabe al cumplirse el tope', async () => {
    document.cookie = HINT
    const answer = vi.fn()
    void isMember(() => new Promise(() => {})).then(answer)
    await vi.advanceTimersByTimeAsync(WAIT_MS - 1)
    expect(answer).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(answer).toHaveBeenCalledExactlyOnceWith(null)
  })
})
