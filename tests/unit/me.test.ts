// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { SHARED_ME_KEY, accountChanged, getMe, subscribe } from '@/lib/site/me'

// SA-41: la única fuente de sesión del navegador. Una petición a /api/me por carga de página,
// compartida por el script de los anuncios, la cabecera y los comentarios, y ninguna sin el
// indicio de sesión (SA-12).
const cookies = ['ta-member', 'ta-last-method', 'ta-premium', 'ta-theme']
// `Expires` y no `Max-Age=0`: happy-dom deja esa cookie, vacía, hasta que el reloj avanza.
const clear = () => {
  for (const name of cookies)
    document.cookie = `${name}=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT`
  delete (window as unknown as Record<string, unknown>)[SHARED_ME_KEY]
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
let fetch: ReturnType<typeof vi.fn>

beforeEach(() => {
  clear()
  history.replaceState(null, '', '/una-guia')
  fetch = vi.fn(async () => json({ signedIn: true, name: 'Mariana' }))
  vi.stubGlobal('fetch', fetch)
})
afterEach(() => {
  clear()
  vi.unstubAllGlobals()
})

describe('getMe', () => {
  it('sin indicio de sesión no pide nada y no sabe de nadie', async () => {
    document.cookie = 'ta-theme=arcano; Path=/'
    expect(await getMe()).toBeNull()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('con el indicio pide una sola vez, sin caché y con sus cookies, para todos', async () => {
    document.cookie = 'ta-member=1; Path=/'
    const [a, b] = await Promise.all([getMe(), getMe()])
    expect(a).toEqual({ signedIn: true, name: 'Mariana' })
    expect(b).toBe(a)
    expect(await getMe()).toBe(a)
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch).toHaveBeenCalledWith('/api/me', { cache: 'no-store', credentials: 'same-origin' })
  })

  it('usa la petición que el script de los anuncios empezó en el <head>', async () => {
    document.cookie = 'ta-member=1; Path=/'
    const started = Promise.resolve({ signedIn: false })
    ;(window as unknown as Record<string, unknown>)[SHARED_ME_KEY] = started
    expect(await getMe()).toEqual({ signedIn: false })
    expect(fetch).not.toHaveBeenCalled()
  })

  it('en /cuenta, que ya comprobó la sesión en el servidor, pide aunque falte el indicio', async () => {
    history.replaceState(null, '', '/cuenta/privacidad')
    expect(await getMe()).toMatchObject({ signedIn: true })
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['un 500', async () => json({}, 500)],
    ['sin red', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['algo que no es JSON', async () => new Response('<html>')],
  ])(
    'con %s da null a todos los que esperan, y quien pregunte luego lo intenta otra vez',
    async (_, answer) => {
      document.cookie = 'ta-member=1; Path=/'
      fetch.mockImplementationOnce(answer)
      expect(await Promise.all([getMe(), getMe()])).toEqual([null, null])
      expect(fetch).toHaveBeenCalledTimes(1)
      expect(await getMe()).toMatchObject({ signedIn: true })
      expect(await getMe()).toMatchObject({ signedIn: true })
      expect(fetch).toHaveBeenCalledTimes(2)
    },
  )

  it('si falló la petición de los anuncios, tampoco se queda guardada', async () => {
    document.cookie = 'ta-member=1; Path=/'
    ;(window as unknown as Record<string, unknown>)[SHARED_ME_KEY] = Promise.resolve(null)
    expect(await getMe()).toBeNull()
    expect(await getMe()).toMatchObject({ signedIn: true })
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  describe('quien salió conserva ta-last-method: se pregunta una vez y se apunta un 0', () => {
    const out = async () => json({ signedIn: false, ended: true })
    beforeEach(() => {
      document.cookie = 'ta-last-method=email; Path=/'
    })

    it('sin sesión lo apunta, y la página siguiente no pregunta', async () => {
      fetch.mockImplementation(out)
      expect(await getMe()).toEqual({ signedIn: false, ended: true })
      expect(document.cookie).toContain('ta-member=0')
      delete (window as unknown as Record<string, unknown>)[SHARED_ME_KEY]
      expect(await getMe()).toBeNull()
      expect(fetch).toHaveBeenCalledTimes(1)
    })

    it('si alguien entró mientras llegaba la respuesta, su indicio se queda', async () => {
      fetch.mockImplementation(async () => {
        document.cookie = 'ta-member=1; Path=/'
        return out()
      })
      await getMe()
      expect(document.cookie).toContain('ta-member=1')
    })

    // Se preguntó con un indicio que ya no valía, o en la beta falló la lista: el servidor no da
    // por cerrada la sesión, también si preguntó el script de los anuncios antes que `getMe`.
    it.each(['getMe', 'el script de los anuncios'])(
      'sin «ended» no apunta el 0 (pregunta %s): la página siguiente lo confirma',
      async (who) => {
        fetch.mockImplementation(async () => json({ signedIn: false }))
        if (who !== 'getMe') {
          ;(window as unknown as Record<string, unknown>)[SHARED_ME_KEY] = Promise.resolve({
            signedIn: false,
          })
        }
        expect(await getMe()).toEqual({ signedIn: false })
        await getMe()
        expect(document.cookie).not.toContain('ta-member')
      },
    )

    it('un fallo no apunta nada', async () => {
      fetch.mockImplementation(async () => json({}, 500))
      expect(await getMe()).toBeNull()
      expect(document.cookie).not.toContain('ta-member')
    })
  })

  it('un visitante sin ta-last-method no recibe ninguna cookie', async () => {
    history.replaceState(null, '', '/cuenta')
    fetch.mockImplementation(async () => json({ signedIn: false }))
    await getMe()
    expect(document.cookie).toBe('')
  })

  it('un fallo que llega tarde no borra la respuesta nueva', async () => {
    document.cookie = 'ta-member=1; Path=/'
    let fail = () => {}
    fetch.mockImplementationOnce(
      () => new Promise((_, reject) => (fail = () => reject(new Error('sin red')))),
    )
    const late = getMe()
    accountChanged()
    expect(await getMe()).toMatchObject({ signedIn: true })
    fail()
    expect(await late).toBeNull()
    await getMe()
    expect(fetch).toHaveBeenCalledTimes(2)
  })
})

describe('subscribe y accountChanged', () => {
  it('un cambio de cuenta avisa a todos y entre todos piden una vez más', async () => {
    document.cookie = 'ta-member=1; Path=/'
    await getMe()
    const seen: unknown[] = []
    const stops = [0, 1].map(() => subscribe(() => void getMe().then((me) => seen.push(me))))
    fetch.mockImplementation(async () => json({ signedIn: true, name: 'Lin' }))

    accountChanged()
    await vi.waitFor(() => expect(seen).toHaveLength(2))
    expect(seen[0]).toEqual({ signedIn: true, name: 'Lin' })
    expect(fetch).toHaveBeenCalledTimes(2)

    for (const stop of stops) stop()
    accountChanged()
    await Promise.resolve()
    expect(seen).toHaveLength(2)
  })
})
