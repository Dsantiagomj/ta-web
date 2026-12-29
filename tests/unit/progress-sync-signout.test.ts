// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CHARACTER_KEY } from '@/lib/checklists/progress/character'
import { RECENT_CHARACTERS_KEY } from '@/lib/checklists/progress/character-list'
import { PROGRESS_KEY } from '@/lib/checklists/progress/store'
import { GUEST_KEY } from '@/lib/progress-sync/guest'
import {
  LOCK_KEY,
  QUEUE_KEY,
  STATE_KEY,
  enqueue,
  readQueue,
  readState,
} from '@/lib/progress-sync/queue'
import { beforeSignOut, clearLocalProgress } from '@/lib/progress-sync/signout'
import { createSync, type FlushResult, type Sync } from '@/lib/progress-sync/sync'

const forgetThisDevice = vi.hoisted(() => vi.fn(async () => {}))
vi.mock('@/lib/offline/start', () => ({ forgetThisDevice }))
const getMe = vi.hoisted(() => vi.fn(async (): Promise<unknown> => null))
vi.mock('@/lib/site/me', () => ({ getMe }))

// PROG-7. Cerrar sesión: primero se envía, después se borra el progreso del navegador y solo
// entonces se sale. Un envío que falla no borra nada.

const soul = { kind: 'soul', key: '62', at: 10 } as const

function fakeSync(results: FlushResult[], events: string[], after?: () => void): Sync {
  let i = 0
  return {
    flush: vi.fn(async () => {
      events.push('flush')
      after?.()
      return results[Math.min(i++, results.length - 1)]!
    }),
    pull: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(() => void events.push('stop')),
    stopped: false,
  } as unknown as Sync
}

function seeded() {
  const storage = window.localStorage
  storage.clear()
  storage.setItem(PROGRESS_KEY, '{"v":1}')
  storage.setItem(STATE_KEY, '{"v":1,"profile":"p"}')
  storage.setItem(LOCK_KEY, '{}')
  // Los personajes de la cuenta (PREM-1): con la sesión, se van.
  storage.setItem(CHARACTER_KEY, '{"v":1,"active":"p","list":[]}')
  storage.setItem(RECENT_CHARACTERS_KEY, '["p"]')
  storage.setItem('ta-web:tema', 'oscuro')
  return storage
}
const left = (storage: Storage) => Object.keys(storage).sort()

describe('antes de cerrar sesión', () => {
  let storage: Storage
  beforeEach(() => {
    storage = seeded()
  })

  it('envía, luego borra el progreso, la cola y el estado, y deja lo demás', async () => {
    enqueue(storage, [soul])
    const events: string[] = []
    // El servidor lo recibió todo: la cola queda vacía tras enviar.
    const sync = fakeSync(['ok'], events, () => storage.removeItem(QUEUE_KEY))
    // Un almacén que apunta cada borrado, para ver que llega después del envío.
    const recording = {
      getItem: (key: string) => storage.getItem(key),
      setItem: (key: string, value: string) => storage.setItem(key, value),
      removeItem: (key: string) => {
        events.push(`borra ${key}`)
        storage.removeItem(key)
      },
    }
    expect(await beforeSignOut({ storage: recording, sync })).toBe(true)
    expect(sync.flush).toHaveBeenCalledWith({ wait: true })
    expect(events.indexOf('flush')).toBe(0)
    expect(events.indexOf('stop')).toBeLessThan(events.indexOf(`borra ${PROGRESS_KEY}`))
    expect(left(storage)).toEqual(['ta-web:tema'])
  })

  it('con el diálogo de importar sin contestar no borra nada: lo de este navegador no está en la cuenta', async () => {
    storage.setItem(STATE_KEY, JSON.stringify({ v: 1, pending: true }))
    const sync = fakeSync(['ok'], [])
    expect(await beforeSignOut({ storage, sync })).toBe(true)
    expect(sync.flush).not.toHaveBeenCalled()
    expect(storage.getItem(PROGRESS_KEY)).toBe('{"v":1}')
  })

  it.each<FlushResult>(['retry', 'rate-limited', 'busy'])(
    'si no se pudo enviar (%s) no borra nada y no deja salir',
    async (result) => {
      enqueue(storage, [soul])
      const sync = fakeSync([result], [])
      expect(await beforeSignOut({ storage, sync })).toBe(false)
      expect(storage.getItem(PROGRESS_KEY)).toBe('{"v":1}')
      expect(readQueue(storage)).toEqual([soul])
      expect(sync.stop).not.toHaveBeenCalled()
    },
  )

  it('con la sesión caducada (401) y marcas sin enviar, sale sin borrar nada', async () => {
    enqueue(storage, [soul])
    const sync = fakeSync(['stopped'], [])
    expect(await beforeSignOut({ storage, sync })).toBe(true)
    expect(storage.getItem(PROGRESS_KEY)).toBe('{"v":1}')
    expect(readQueue(storage)).toEqual([soul])
  })

  it('con la sesión caducada pero la cola vacía, el servidor ya lo tiene todo: borra', async () => {
    const sync = fakeSync(['stopped'], [])
    expect(await beforeSignOut({ storage, sync })).toBe(true)
    expect(storage.getItem(PROGRESS_KEY)).toBeNull()
  })

  it('lo que se marca mientras se envía también se envía antes de borrar', async () => {
    const events: string[] = []
    let calls = 0
    const sync = fakeSync(['ok', 'ok'], events, () => {
      calls += 1
      // La primera vez se vacía y, mientras tanto, entra otra marca; la segunda se vacía de verdad.
      if (calls === 1) enqueue(storage, [soul])
      else storage.removeItem(QUEUE_KEY)
    })
    expect(await beforeSignOut({ storage, sync })).toBe(true)
    expect(events.filter((e) => e === 'flush')).toHaveLength(2)
    expect(storage.getItem(PROGRESS_KEY)).toBeNull()
  })

  it('lo marcado sin sincronizador se envía antes de borrar; sin red, no se borra', async () => {
    storage.setItem(PROGRESS_KEY, JSON.stringify({ v: 1, quests: {}, souls: { '62': 1000 } }))
    const offline = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
    const idle = createSync({ storage, fetch: offline, locks: null })
    expect(await beforeSignOut({ storage, sync: idle })).toBe(false)
    expect(storage.getItem(PROGRESS_KEY)).not.toBeNull()

    const online = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ stored: 1, skipped: 0, now: 5 })))
    const sync = createSync({ storage, fetch: online, locks: null })
    expect(await beforeSignOut({ storage, sync })).toBe(true)
    const body = JSON.parse(String(online.mock.calls[0]![1].body)) as { entries: unknown[] }
    expect(body.entries).toEqual([{ kind: 'soul', key: '62', at: 1000 }])
    expect(storage.getItem(PROGRESS_KEY)).toBeNull()
  })

  it('con un sincronizador de verdad y sin red, la cola y el progreso se quedan', async () => {
    const fetch = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
    const sync = createSync({ storage, fetch, locks: null })
    enqueue(storage, [soul])
    expect(await beforeSignOut({ storage, sync })).toBe(false)
    expect(storage.getItem(PROGRESS_KEY)).toBe('{"v":1}')
    expect(readQueue(storage)).toEqual([soul])
    sync.stop()
  })

  it('con un sincronizador de verdad y el servidor conforme, borra todo lo del progreso', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ stored: 1, skipped: 0, now: 5 })))
    const sync = createSync({ storage, fetch, locks: null })
    enqueue(storage, [soul])
    expect(await beforeSignOut({ storage, sync })).toBe(true)
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(left(storage)).toEqual(['ta-web:tema'])
  })

  describe('con progreso que se dejó fuera de la cuenta (leftOut)', () => {
    const local = { v: 1, quests: {}, souls: { '62': 1000 } }
    beforeEach(() => {
      storage.setItem(PROGRESS_KEY, JSON.stringify(local))
      storage.setItem(
        STATE_KEY,
        JSON.stringify({ v: 1, profile: 'p', capturedAt: 1000, leftOut: true }),
      )
    })
    const ID = '0f8b1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d'
    /** /api/progress/imports empieza el lote; /api/progress lo guarda. */
    const server = () =>
      vi.fn(async (url: string, _init?: RequestInit) =>
        url === '/api/progress/imports'
          ? new Response(JSON.stringify({ id: ID, profile: 'p' }), {
              status: 201,
            })
          : new Response(JSON.stringify({ stored: 1, skipped: 0, now: 5 })),
      )
    const posts = (fetch: ReturnType<typeof server>, url: string) =>
      fetch.mock.calls
        .filter(([to]) => to === url)
        .map(
          ([, init]) => JSON.parse(String((init as RequestInit).body)) as Record<string, unknown>,
        )

    it('pregunta antes de enviar o borrar nada', async () => {
      const sync = fakeSync(['ok'], [])
      const ask = vi.fn().mockResolvedValue('cancel')
      await beforeSignOut({ storage, sync, ask })
      expect(ask).toHaveBeenCalledTimes(1)
      expect(sync.flush).not.toHaveBeenCalled()
      expect(storage.getItem(PROGRESS_KEY)).not.toBeNull()
    })

    it('«Importarlo y salir» lo envía en una importación que se puede deshacer y luego borra (UX-02)', async () => {
      const fetch = server()
      const sync = createSync({ storage, fetch, locks: null })
      const ask = vi.fn().mockResolvedValue('import')
      expect(await beforeSignOut({ storage, sync, ask, fetch })).toBe(true)
      expect(posts(fetch, '/api/progress/imports')).toEqual([{ profile: 'p' }])
      expect(posts(fetch, '/api/progress')).toEqual([
        { profile: 'p', import: ID, entries: [{ kind: 'soul', key: '62', at: 1000 }] },
      ])
      expect(left(storage)).toEqual(['ta-web:tema'])
    })

    it('«Importarlo y salir» con el envío fallido no borra nada y no deja salir', async () => {
      const fetch = vi.fn(async (url: string) => {
        if (url === '/api/progress/imports') return server()(url)
        throw new TypeError('Failed to fetch')
      })
      const sync = createSync({ storage, fetch, locks: null })
      expect(await beforeSignOut({ storage, sync, ask: async () => 'import', fetch })).toBe(false)
      expect(storage.getItem(PROGRESS_KEY)).not.toBeNull()
      expect(readQueue(storage)).toEqual([{ kind: 'soul', key: '62', at: 1000 }])
      sync.stop()
    })

    it('«Importarlo y salir» no pisa lo que otra pestaña escribió mientras empezaba la importación', async () => {
      const fetch = vi.fn(async (url: string) => {
        if (url === '/api/progress/imports') {
          // Otra pestaña sincroniza mientras tanto y apunta su propio capturedAt.
          storage.setItem(
            STATE_KEY,
            JSON.stringify({ v: 1, profile: 'p', capturedAt: 2000, leftOut: true }),
          )
          return server()(url)
        }
        throw new TypeError('Failed to fetch')
      })
      const sync = createSync({ storage, fetch, locks: null })
      expect(await beforeSignOut({ storage, sync, ask: async () => 'import', fetch })).toBe(false)
      expect(readState(storage)).toMatchObject({ capturedAt: 2000, importId: ID })
      sync.stop()
    })

    it('«Importarlo y salir» sin poder empezar la importación no envía, no borra y no deja salir', async () => {
      const fetch = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
      const sync = createSync({ storage, fetch, locks: null })
      const before = left(storage).map((key) => [key, storage.getItem(key)])
      expect(await beforeSignOut({ storage, sync, ask: async () => 'import', fetch })).toBe(false)
      expect(readQueue(storage)).toEqual([])
      expect(left(storage).map((key) => [key, storage.getItem(key)])).toEqual(before)
      sync.stop()
    })

    it('«Importarlo y salir» con la sesión caducada sale sin borrar nada', async () => {
      const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 401 }))
      const sync = createSync({ storage, fetch, locks: null })
      expect(await beforeSignOut({ storage, sync, ask: async () => 'import', fetch })).toBe(true)
      expect(storage.getItem(PROGRESS_KEY)).not.toBeNull()
      expect(readQueue(storage)).toEqual([])
      sync.stop()
    })

    it('«Importarlo y salir» en un personaje que no guarda sale sin enviar ni borrar nada', async () => {
      const fetch = vi.fn(async (url: string) =>
        url === '/api/progress/imports'
          ? new Response(JSON.stringify({ error: 'profile_read_only' }), { status: 403 })
          : new Response(JSON.stringify({ stored: 1, skipped: 0, now: 5 })),
      )
      const sync = createSync({ storage, fetch, locks: null })
      expect(await beforeSignOut({ storage, sync, ask: async () => 'import', fetch })).toBe(true)
      // El servidor no lo guardaría: se queda en el navegador, no se pierde.
      expect(posts(fetch as never, '/api/progress')).toEqual([])
      expect(storage.getItem(PROGRESS_KEY)).not.toBeNull()
      sync.stop()
    })

    it('«Importarlo y salir» otra vez tras un envío fallido sigue con la misma importación', async () => {
      const offline = vi.fn(async (url: string) => {
        if (url === '/api/progress/imports') return server()(url)
        throw new TypeError('Failed to fetch')
      })
      const first = createSync({ storage, fetch: offline, locks: null })
      expect(
        await beforeSignOut({ storage, sync: first, ask: async () => 'import', fetch: offline }),
      ).toBe(false)
      first.stop()
      const fetch = server()
      const sync = createSync({ storage, fetch, locks: null })
      expect(await beforeSignOut({ storage, sync, ask: async () => 'import', fetch })).toBe(true)
      expect(posts(fetch, '/api/progress/imports')).toEqual([])
      expect(posts(fetch, '/api/progress')).toEqual([
        { profile: 'p', import: ID, entries: [{ kind: 'soul', key: '62', at: 1000 }] },
      ])
    })

    it('«Importarlo y salir» no reutiliza la importación que dejó el diálogo: empieza la suya', async () => {
      const old = '11111111-2222-4333-8444-555555555555'
      storage.setItem(
        STATE_KEY,
        JSON.stringify({ v: 1, profile: 'p', capturedAt: 1000, leftOut: true, importId: old }),
      )
      const fetch = server()
      const sync = createSync({ storage, fetch, locks: null })
      expect(await beforeSignOut({ storage, sync, ask: async () => 'import', fetch })).toBe(true)
      expect(posts(fetch, '/api/progress/imports')).toEqual([{ profile: 'p' }])
      expect(posts(fetch, '/api/progress')).toEqual([
        { profile: 'p', import: ID, entries: [{ kind: 'soul', key: '62', at: 1000 }] },
      ])
    })

    it('«Salir y borrarlo» borra como siempre, sin enviar lo que se dejó fuera', async () => {
      const fetch = server()
      const sync = createSync({ storage, fetch, locks: null })
      expect(await beforeSignOut({ storage, sync, ask: async () => 'discard' })).toBe(true)
      expect(fetch).not.toHaveBeenCalled()
      expect(left(storage)).toEqual(['ta-web:tema'])
    })

    it('«Cancelar» no cambia nada y no deja salir', async () => {
      const fetch = server()
      const sync = createSync({ storage, fetch, locks: null })
      const before = left(storage).map((key) => [key, storage.getItem(key)])
      expect(await beforeSignOut({ storage, sync, ask: async () => 'cancel' })).toBe('cancelled')
      expect(fetch).not.toHaveBeenCalled()
      expect(left(storage).map((key) => [key, storage.getItem(key)])).toEqual(before)
      sync.stop()
    })

    it('sin leftOut no pregunta y todo sigue como antes', async () => {
      storage.setItem(STATE_KEY, JSON.stringify({ v: 1, profile: 'p', capturedAt: 1000 }))
      const ask = vi.fn()
      const sync = createSync({ storage, fetch: server(), locks: null })
      expect(await beforeSignOut({ storage, sync, ask })).toBe(true)
      expect(ask).not.toHaveBeenCalled()
      expect(left(storage)).toEqual(['ta-web:tema'])
    })
  })
})

// UX-01. Lo que se apartó al entrar (la oferta ya estaba contestada en la cuenta) es de este
// navegador, no de la cuenta: al salir vuelve a ser el progreso del navegador.
describe('lo apartado al entrar', () => {
  const guest = '{"v":1,"quests":{"1203":{"o":"done","at":100}}}'

  it('al cerrar sesión, tras borrar lo de la cuenta, vuelve al navegador', async () => {
    const storage = seeded()
    storage.setItem(GUEST_KEY, guest)
    const events: string[] = []
    expect(await beforeSignOut({ storage, sync: fakeSync(['ok'], events) })).toBe(true)
    expect(storage.getItem(PROGRESS_KEY)).toBe(guest)
    expect(left(storage)).toEqual([PROGRESS_KEY, 'ta-web:tema'].sort())
  })

  it('si no se pudo enviar, no se borra nada y lo apartado sigue apartado', async () => {
    const storage = seeded()
    storage.setItem(GUEST_KEY, guest)
    expect(await beforeSignOut({ storage, sync: fakeSync(['retry'], []) })).toBe(false)
    expect(storage.getItem(GUEST_KEY)).toBe(guest)
    expect(storage.getItem(PROGRESS_KEY)).toBe('{"v":1}')
  })

  it('al borrar la cuenta también vuelve al navegador: nunca fue de la cuenta', async () => {
    const storage = seeded()
    storage.setItem(GUEST_KEY, guest)
    await clearLocalProgress({ storage, sync: fakeSync(['ok'], []) })
    expect(storage.getItem(PROGRESS_KEY)).toBe(guest)
    expect(storage.getItem(GUEST_KEY)).toBeNull()
  })
})

// AUTH-11. Borrar la cuenta: el progreso del navegador se borra sin enviarlo.
describe('clearLocalProgress', () => {
  it('borra el progreso, la cola, el estado y el préstamo, sin enviar nada, y deja lo demás', async () => {
    const storage = seeded()
    const events: string[] = []
    const sync = fakeSync(['ok'], events)
    await clearLocalProgress({ storage, sync })
    expect(sync.flush).not.toHaveBeenCalled()
    expect(events).toEqual(['stop'])
    expect(left(storage)).toEqual(['ta-web:tema'])
  })

  it('sin almacenamiento ni sincronización activa no falla', async () => {
    seeded()
    await expect(clearLocalProgress()).resolves.toBeUndefined()
    expect(left(window.localStorage)).toEqual(['ta-web:tema'])
  })
})

// Lo que la cuenta deja en el navegador además del progreso: por dónde iba cada personaje, el paso
// y la letra de «Encima del juego» y las guías sin conexión. Se va con cada salida que elige el
// miembro, la de la cabecera, «Cerrar sesión en todos» y borrar la cuenta, no solo con la primera.
describe('los rastros de la cuenta', () => {
  const PLANNER = 'ta-web:planner:p'
  const traces = {
    'ta-web:resume': '{"v":1,"by":{}}',
    'ta-encima:tamano': '2',
    'ta-encima:cazador-de-serpientes': '4',
    'ta-encima-agrandada': '1',
    'ta-web:tablero-aviso': 'm1',
    'ta-web:checklist-settings': '{"size":"3"}',
    'ta-web:almanax': '{"count":40}',
  }
  const device = {
    'ta-theme': 'amakna',
    'ta-web:backup-at': '1000',
    'ta-web:notice-closed': 'aviso',
  }
  let storage: Storage
  beforeEach(() => {
    storage = seeded()
    storage.removeItem('ta-web:tema')
    forgetThisDevice.mockReset().mockResolvedValue(undefined)
    for (const [key, value] of Object.entries({ ...traces, ...device })) storage.setItem(key, value)
    storage.setItem(PLANNER, '{"picks":["dofus-ocre"]}')
    sessionStorage.setItem('ta-web:entrar-correo', 'kiwi@example.com')
    sessionStorage.setItem('ta-web:tablero-borradores', '{}')
    sessionStorage.setItem('ta-web:tablero-vuelta', '{}')
    // La cuenta contesta que guardó lo del planificador.
    vi.stubGlobal('fetch', async () => Response.json({ now: 1 }))
  })
  afterEach(() => vi.unstubAllGlobals())
  const kept = () => left(storage).filter((key) => key in traces)

  it('al salir se borran, con las guías sin conexión y el correo que esperaba verificarse', async () => {
    expect(await beforeSignOut({ storage, sync: fakeSync(['ok'], []) })).toBe(true)
    expect(kept()).toEqual([])
    expect(forgetThisDevice).toHaveBeenCalledTimes(1)
    expect(sessionStorage).toHaveLength(0)
  })

  describe('lo del planificador', () => {
    const answer = (status: number, body: unknown = {}) =>
      vi.fn(
        async (_url: string, _init?: RequestInit) => new Response(JSON.stringify(body), { status }),
      )
    const out = (fetcher: ReturnType<typeof answer>, results: FlushResult[] = ['ok']) =>
      beforeSignOut({ storage, sync: fakeSync(results, []), fetch: fetcher })
    const profiles = (fetcher: ReturnType<typeof answer>) =>
      fetcher.mock.calls.map(([, init]) => JSON.parse(init!.body as string).profile)

    it('se envía a la cuenta, el de cada personaje a su nombre, y después se borra', async () => {
      const kiwi = { id: 'p', name: 'Kiwi', server: null, head: null, readOnly: false }
      const list = [kiwi, { ...kiwi, id: 'p2' }]
      storage.setItem(CHARACTER_KEY, JSON.stringify({ v: 1, active: 'p', list }))
      storage.setItem(`${PLANNER}2`, '{"picks":["ocre"]}')
      const fetcher = answer(200)
      expect(await out(fetcher)).toBe(true)
      expect(profiles(fetcher)).toEqual(['p', 'p2'])
      expect(left(storage)).toEqual(Object.keys(device).sort())
    })

    it('los personajes también los dice la sesión, y lo de otra cuenta y lo suelto no se tocan', async () => {
      const others = ['ta-web:planner', 'ta-web:planner:otra-cuenta']
      for (const key of ['ta-web:planner:q', ...others]) storage.setItem(key, '{"picks":["ocre"]}')
      getMe.mockResolvedValueOnce({ signedIn: true, profiles: [{ id: 'q' }] })
      const fetcher = answer(200)
      expect(await out(fetcher)).toBe(true)
      expect(profiles(fetcher)).toEqual(['p', 'q'])
      expect(left(storage)).toEqual([...Object.keys(device), ...others].sort())
    })

    it('si no se pudo enviar no se sale ni se borra nada, tampoco el progreso', async () => {
      expect(await out(answer(503))).toBe(false)
      expect(storage.getItem(PLANNER)).toBe('{"picks":["dofus-ocre"]}')
      expect(storage.getItem(PROGRESS_KEY)).not.toBeNull()
    })

    it.each([
      ['con la sesión caducada', 401, {}],
      ['si su personaje es de solo lectura', 403, { error: 'profile_read_only' }],
      ['con un servidor que aún no lo guarda', 400, { error: 'invalid_entries', indexes: [0] }],
    ])('%s se sale y se queda en el navegador: solo está aquí', async (_, status, body) => {
      expect(await out(answer(status, body))).toBe(true)
      expect(left(storage)).toEqual([...Object.keys(device), PLANNER].sort())
    })

    it('si el navegador no deja leerlo, no se borra: no se sabe si se envió', async () => {
      const blocked = {
        getItem: (key: string) => {
          if (key === PLANNER) throw new DOMException('bloqueado', 'SecurityError')
          return storage.getItem(key)
        },
        setItem: (key: string, value: string) => storage.setItem(key, value),
        removeItem: (key: string) => storage.removeItem(key),
      }
      const sync = fakeSync(['ok'], [])
      expect(await beforeSignOut({ storage: blocked, sync, fetch: answer(200) })).toBe(true)
      expect(storage.getItem(PLANNER)).toBe('{"picks":["dofus-ocre"]}')
    })

    it('si se cancela la salida no se borra, aunque ya esté en la cuenta', async () => {
      storage.setItem(STATE_KEY, JSON.stringify({ v: 1, profile: 'p', leftOut: true }))
      const ready = await beforeSignOut({
        storage,
        sync: fakeSync(['ok'], []),
        fetch: answer(200),
        ask: async () => 'cancel',
      })
      expect(ready).toBe('cancelled')
      expect(storage.getItem(PLANNER)).toContain('dofus-ocre')
    })
  })

  it('al pulsar «Cerrar sesión» con la sesión caducada, el progreso sin enviar se queda y ellos no', async () => {
    enqueue(storage, [soul])
    expect(await beforeSignOut({ storage, sync: fakeSync(['stopped'], []) })).toBe(true)
    expect(storage.getItem(PROGRESS_KEY)).not.toBeNull()
    expect(kept()).toEqual([])
  })

  it('si no se puede salir no se borra nada', async () => {
    enqueue(storage, [soul])
    expect(await beforeSignOut({ storage, sync: fakeSync(['retry'], []) })).toBe(false)
    expect(kept()).toEqual(Object.keys(traces).sort())
    expect(forgetThisDevice).not.toHaveBeenCalled()
  })

  it('si las guías sin conexión no se pueden borrar, se sale igual', async () => {
    forgetThisDevice.mockRejectedValue(new DOMException('blocked', 'SecurityError'))
    expect(await beforeSignOut({ storage, sync: fakeSync(['ok'], []) })).toBe(true)
    expect(kept()).toEqual([])
  })

  it('al borrar la cuenta se va también lo del planificador de sus personajes, y nada de otra cuenta', async () => {
    const kiwi = { id: 'p', name: 'Kiwi', server: null, head: null, readOnly: false }
    const list = [kiwi, { ...kiwi, id: 'p2' }]
    storage.setItem(CHARACTER_KEY, JSON.stringify({ v: 1, active: 'p', list }))
    const others = ['ta-web:planner', 'ta-web:planner:otra-cuenta']
    for (const key of [`${PLANNER}2`, ...others]) storage.setItem(key, '{"picks":["ocre"]}')
    await clearLocalProgress({ storage })
    expect(left(storage)).toEqual([...Object.keys(device), ...others].sort())
    expect(forgetThisDevice).toHaveBeenCalledTimes(1)
  })

  // «Cerrar sesión en todos» que falla ya borró `ta-web:character`, y el miembro sigue dentro: si
  // después elimina la cuenta, sus personajes los dice la sesión de la página.
  it('sin la lista en el navegador, los personajes los dice la sesión', async () => {
    storage.removeItem(CHARACTER_KEY)
    storage.setItem('ta-web:planner:q', '{}')
    storage.setItem('ta-web:planner:otro', '{}')
    getMe.mockResolvedValueOnce({ signedIn: true, profiles: [{ id: 'p' }, { id: 'q' }] })
    await clearLocalProgress({ storage })
    expect(left(storage)).toEqual([...Object.keys(device), 'ta-web:planner:otro'].sort())
  })

  // Si se cierra la pestaña o algo no contesta, lo de la cuenta borrada no puede quedarse.
  it('lo que ya se sabe que es de la cuenta se borra sin esperar a las guías ni a la sesión', async () => {
    const waiting = clearLocalProgress({ storage })
    // Aquí aún no contestó nadie: es lo que quedaría si la pestaña se cerrara ahora.
    expect(left(storage).filter((key) => key.startsWith('ta-web:planner'))).toEqual([])
    await waiting
  })

  it('lo que el planificador guardó sin personaje no es de ninguna cuenta: se queda', async () => {
    storage.removeItem(CHARACTER_KEY)
    storage.setItem('ta-web:planner', '{"picks":["ocre"]}')
    await clearLocalProgress({ storage })
    expect(left(storage)).toEqual([...Object.keys(device), 'ta-web:planner'].sort())
  })
})
