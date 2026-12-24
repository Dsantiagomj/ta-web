// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  PROGRESS_KEY,
  emptyProgress,
  parseProgress,
  readProgress,
  updateProgress,
  writeProgress,
} from '@/lib/checklists/progress/store'
import { onProgressChange } from '@/lib/checklists/progress/follow'
import { setSoul } from '@/lib/checklists/progress/souls'
import { QUEUE_KEY, STATE_KEY, enqueue, readQueue, readState } from '@/lib/progress-sync/queue'
import { FLUSH_DELAY_MS, createSync, type Sync } from '@/lib/progress-sync/sync'

// PROG-5. El sincronizador: la cola, el retraso, ocultar o cerrar la pestaña, sin red, 401, 429,
// traer y mezclar, y un solo envío a la vez entre pestañas.

const json = (body: unknown, init: ResponseInit = {}) =>
  new Response(JSON.stringify(body), { status: 200, ...init })

type Call = { url: string; method: string; body?: { entries: unknown[] }; keepalive?: boolean }

function server(handler: (call: Call) => Response | Promise<Response>) {
  const calls: Call[] = []
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    const call: Call = {
      url,
      method: init?.method ?? 'GET',
      body: init?.body ? (JSON.parse(String(init.body)) as Call['body']) : undefined,
      keepalive: init?.keepalive,
    }
    calls.push(call)
    return handler(call)
  })
  return { fetch, calls }
}

const okServer = () =>
  server((call) =>
    call.method === 'POST'
      ? json({ stored: call.body?.entries.length ?? 0, skipped: 0, now: 5_000_000 })
      : json({ profile: 'p', now: 5_000_000, entries: [] }),
  )

/** Lo que hace una isla: guardar `ta-web:progress` con `writeProgress`. */
function tick(quest: string, at: number) {
  const progress = readProgress(window.localStorage)
  progress.quests[quest] = { o: 'done', at }
  writeProgress(window.localStorage, progress)
}

let sync: Sync | undefined
const make = (fetch: ReturnType<typeof server>['fetch'], extra = {}) => {
  sync = createSync({
    storage: window.localStorage,
    fetch,
    now: () => Date.now(),
    locks: null,
    ...extra,
  })
  return sync
}

beforeEach(() => {
  vi.useFakeTimers({ now: 1_000_000 })
  window.localStorage.clear()
})
afterEach(() => {
  sync?.stop()
  sync = undefined
  vi.useRealTimers()
})

/** Avanza el reloj y deja correr las promesas encadenadas de lo que disparó. */
const advance = async (ms: number) => {
  await vi.advanceTimersByTimeAsync(ms)
  for (let i = 0; i < 8; i++) await vi.advanceTimersByTimeAsync(0)
}

const started = async (s: Sync) => {
  s.start()
  await advance(0)
}

describe('escrituras en la cola', () => {
  it('una marca de una isla entra en la cola de localStorage sin enviarse al instante', async () => {
    const api = okServer()
    await started(make(api.fetch))
    api.calls.length = 0
    tick('1203', 100)
    expect(readQueue(window.localStorage)).toEqual([
      { kind: 'quest', key: '1203', at: 100, value: { o: 'done' } },
    ])
    expect(window.localStorage.getItem(QUEUE_KEY)).not.toBeNull()
    expect(api.calls).toEqual([])
  })

  it('un guardado en otro almacén no entra en la cola', async () => {
    const api = okServer()
    await started(make(api.fetch))
    const other = new Map<string, string>()
    const progress = emptyProgress()
    progress.quests['1203'] = { o: 'done', at: 100 }
    writeProgress(
      {
        getItem: (key) => other.get(key) ?? null,
        setItem: (key, value) => void other.set(key, value),
      },
      progress,
    )
    expect(readQueue(window.localStorage)).toEqual([])
  })

  it('con ownsWrite, un guardado por un envoltorio de localStorage entra en la cola', async () => {
    const api = okServer()
    await started(make(api.fetch, { ownsWrite: () => true }))
    const wrapper = {
      getItem: (key: string) => window.localStorage.getItem(key),
      setItem: (key: string, value: string) => window.localStorage.setItem(key, value),
    }
    const progress = readProgress(window.localStorage)
    progress.quests['1203'] = { o: 'done', at: 100 }
    writeProgress(wrapper, progress)
    expect(readQueue(window.localStorage).map((entry) => entry.key)).toEqual(['1203'])
  })

  it('envía con retraso y junta varias marcas seguidas en una sola petición', async () => {
    const api = okServer()
    await started(make(api.fetch))
    api.calls.length = 0
    tick('1', 100)
    await advance(FLUSH_DELAY_MS - 100)
    tick('2', 110)
    await advance(FLUSH_DELAY_MS - 100)
    expect(api.calls).toEqual([])
    await advance(200)
    expect(api.calls).toHaveLength(1)
    expect(api.calls[0]!.method).toBe('POST')
    expect(api.calls[0]!.body!.entries).toHaveLength(2)
    expect(readQueue(window.localStorage)).toEqual([])
  })

  it('al ocultar la pestaña envía enseguida, sin esperar al retraso', async () => {
    const api = okServer()
    await started(make(api.fetch))
    api.calls.length = 0
    tick('1', 100)
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    await advance(0)
    expect(api.calls.filter((c) => c.method === 'POST')).toHaveLength(1)
    expect(api.calls.find((c) => c.method === 'POST')!.keepalive).toBe(true)
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
  })

  it('al cerrar la pestaña (pagehide) envía enseguida', async () => {
    const api = okServer()
    await started(make(api.fetch))
    api.calls.length = 0
    tick('1', 100)
    window.dispatchEvent(new Event('pagehide'))
    await advance(0)
    expect(api.calls.filter((c) => c.method === 'POST')).toHaveLength(1)
    expect(readQueue(window.localStorage)).toEqual([])
  })

  it('lo que cambia en la cola mientras se envía no se pierde al confirmar', async () => {
    let release: (() => void) | undefined
    const api = server(
      (call) =>
        new Promise<Response>((resolve) => {
          release = () =>
            resolve(
              call.method === 'POST'
                ? json({ stored: 1, skipped: 0, now: 5 })
                : json({ profile: 'p', now: 5, entries: [] }),
            )
        }),
    )
    const s = make(api.fetch)
    s.start()
    await advance(0)
    release?.() // el pull inicial
    await advance(0)
    tick('1', 100)
    const flushing = s.flush()
    await advance(0)
    tick('1', 300) // la misma clave cambia mientras la petición va
    release?.()
    await flushing
    expect(readQueue(window.localStorage)).toEqual([
      { kind: 'quest', key: '1', at: 300, value: { o: 'done' } },
    ])
  })
})

describe('al irse de la página, sin esperar turno', () => {
  /** El candado que no contesta a tiempo: la página muere antes. */
  const late = { request: () => new Promise(() => {}) } as unknown as LockManager
  const posts = (api: ReturnType<typeof server>) => api.calls.filter((c) => c.method === 'POST')
  const bind = (state: object) =>
    localStorage.setItem(STATE_KEY, JSON.stringify({ v: 1, ...state }))
  const leave = () => window.dispatchEvent(new Event('pagehide'))

  it('lo pendiente sale en ese momento, aunque el candado no conteste', async () => {
    bind({ profile: 'lin' })
    const api = okServer()
    await started(make(api.fetch, { locks: late }))
    tick('1', 100)
    leave()
    // Sin esperar a nada: la petición ya está hecha.
    expect(posts(api)).toMatchObject([
      { keepalive: true, body: { profile: 'lin', entries: [{ key: '1' }] } },
    ])
    await advance(0)
    expect(readQueue(localStorage)).toEqual([])
  })

  it('ocultarse y cerrarse seguidos envían una vez; una marca entre los dos también sale', async () => {
    const api = okServer()
    await started(make(api.fetch, { locks: late }))
    tick('1', 100)
    leave()
    leave()
    expect(posts(api)).toHaveLength(1)
    tick('2', 101)
    leave()
    expect(posts(api)[1]?.body?.entries).toMatchObject([{ key: '1' }, { key: '2' }])
    await advance(0)
    expect(readQueue(localStorage)).toEqual([])
  })

  it('sin nada pendiente no envía', async () => {
    const api = okServer()
    await started(make(api.fetch, { locks: late }))
    leave()
    await advance(0)
    expect(posts(api)).toEqual([])
  })

  it('si el servidor pidió esperar (429), espera, y con la página viva sale después', async () => {
    const api = okServer()
    await started(make(api.fetch))
    tick('1', 100)
    bind({ retryAt: Date.now() + 30_000 })
    leave()
    await advance(29_000)
    expect(posts(api)).toEqual([])
    await advance(1_500)
    expect(posts(api)).toHaveLength(1)
  })

  it('lo que solo sabe esta pestaña sale entero en ese momento, aunque vaya en varios trozos', async () => {
    bind({ profile: 'lin' })
    const api = server((call) =>
      // Al cerrarse, la página no llega a ver ninguna respuesta.
      call.method === 'POST'
        ? new Promise<Response>(() => {})
        : json({ profile: 'lin', now: 5_000_000, entries: [] }),
    )
    const onlyHere = Array.from({ length: 600 }, (_, i) => ({
      kind: 'quest' as const,
      key: String(i),
      at: 100,
      value: { o: 'done' },
    }))
    make(api.fetch, { locks: late }).start(onlyHere)
    await advance(0)
    leave()
    expect(posts(api).flatMap((c) => c.body?.entries ?? [])).toHaveLength(600)
  })

  it('un 429 a otro envío frena también los trozos que faltaban', async () => {
    bind({ profile: 'lin' })
    const answers: ((response: Response) => void)[] = []
    const api = server((call) =>
      call.method === 'POST'
        ? new Promise<Response>((answer) => answers.push(answer))
        : json({ profile: 'lin', now: 5_000_000, entries: [] }),
    )
    await started(make(api.fetch))
    const progress = readProgress(localStorage)
    for (let i = 0; i < 600; i++) progress.quests[String(i)] = { o: 'done', at: 100 }
    writeProgress(localStorage, progress)
    await advance(FLUSH_DELAY_MS)
    leave()
    expect(answers).toHaveLength(2)
    answers[0]!(json({}, { status: 429, headers: { 'retry-after': '30' } }))
    await advance(0)
    answers[1]!(json({ stored: 500, skipped: 0, now: 5_000_000 }))
    await advance(0)
    expect(posts(api)).toHaveLength(2)
    expect(readQueue(localStorage)).toHaveLength(100)
  })

  it('lo que va en varios trozos sigue yendo al personaje que se deja si otra pestaña lo cambia', async () => {
    bind({ profile: 'lin' })
    const api = server((call) => {
      // Otra pestaña cambia de personaje en cuanto sale el primer trozo.
      if (call.method === 'POST') bind({ profile: 'kiwi', importId: 'de-kiwi' })
      return json({ stored: 1, skipped: 0, now: 5_000_000, entries: [] })
    })
    await started(make(api.fetch, { locks: late }))
    const progress = readProgress(localStorage)
    for (let i = 0; i < 600; i++) progress.quests[String(i)] = { o: 'done', at: 100 }
    writeProgress(localStorage, progress)
    leave()
    await advance(0)
    expect(posts(api)).toHaveLength(2)
    for (const { body } of posts(api)) {
      expect(body).toMatchObject({ profile: 'lin' })
      expect(body).not.toHaveProperty('import')
    }
    // La importación que empezó el otro personaje no es de este envío.
    expect(readState(localStorage).importId).toBe('de-kiwi')
  })

  it('va en la importación que está a medias, y al vaciar la cola la olvida', async () => {
    bind({ profile: 'lin', importId: 'lote' })
    const api = okServer()
    await started(make(api.fetch, { locks: late }))
    tick('1', 100)
    leave()
    expect(posts(api)).toMatchObject([{ body: { import: 'lote' } }])
    await advance(0)
    expect(readState(localStorage)).not.toHaveProperty('importId')
  })
})

describe('sin red y errores del servidor', () => {
  it('sin red la cola se queda y se reintenta al volver la red', async () => {
    let offline = true
    const api = server((call) => {
      if (offline) throw new TypeError('Failed to fetch')
      return call.method === 'POST'
        ? json({ stored: 1, skipped: 0, now: 5 })
        : json({ profile: 'p', now: 5, entries: [] })
    })
    await started(make(api.fetch))
    tick('1', 100)
    await advance(FLUSH_DELAY_MS + 10)
    expect(readQueue(window.localStorage)).toHaveLength(1)
    offline = false
    window.dispatchEvent(new Event('online'))
    await advance(0)
    expect(readQueue(window.localStorage)).toEqual([])
  })

  it('un 500 reintenta con espera creciente y no pierde nada', async () => {
    let status = 500
    const api = server((call) =>
      call.method === 'POST'
        ? status === 200
          ? json({ stored: 1, skipped: 0, now: 5 })
          : new Response(null, { status })
        : json({ profile: 'p', now: 5, entries: [] }),
    )
    await started(make(api.fetch))
    tick('1', 100)
    await advance(FLUSH_DELAY_MS + 10)
    const posts = () => api.calls.filter((c) => c.method === 'POST').length
    expect(posts()).toBe(1)
    await advance(FLUSH_DELAY_MS) // antes del primer reintento (2x)
    expect(posts()).toBe(1)
    status = 200
    await advance(FLUSH_DELAY_MS * 2)
    expect(posts()).toBe(2)
    expect(readQueue(window.localStorage)).toEqual([])
  })

  it('con un 429 espera lo que dice Retry-After y apunta el aviso para todas las pestañas', async () => {
    let limited = true
    const api = server((call) => {
      if (call.method === 'POST') {
        return limited
          ? new Response(null, { status: 429, headers: { 'Retry-After': '30' } })
          : json({ stored: 1, skipped: 0, now: 5 })
      }
      return json({ profile: 'p', now: 5, entries: [] })
    })
    await started(make(api.fetch))
    tick('1', 100)
    await advance(FLUSH_DELAY_MS + 10)
    const posts = () => api.calls.filter((c) => c.method === 'POST').length
    expect(posts()).toBe(1)
    expect(readState(window.localStorage).retryAt).toBe(Date.now() - 10 + 30_000)
    expect(await sync!.flush()).toBe('rate-limited')
    expect(posts()).toBe(1)
    limited = false
    await advance(30_000)
    expect(posts()).toBe(2)
    expect(readQueue(window.localStorage)).toEqual([])
  })

  it('con un 401 deja de sincronizar y la cola se queda; las marcas nuevas también se apuntan', async () => {
    const api = server((call) =>
      call.method === 'POST'
        ? new Response(null, { status: 401 })
        : json({ profile: 'p', now: 5, entries: [] }),
    )
    const s = make(api.fetch)
    await started(s)
    tick('1', 100)
    await advance(FLUSH_DELAY_MS + 10)
    expect(s.stopped).toBe(true)
    tick('2', 120)
    await advance(FLUSH_DELAY_MS * 4)
    expect(api.calls.filter((c) => c.method === 'POST')).toHaveLength(1)
    expect(readQueue(window.localStorage).map((e) => e.key)).toEqual(['1', '2'])
    expect(await s.flush()).toBe('stopped')
  })

  it('una entrada que el servidor rechaza se suelta sin atascar a las demás', async () => {
    const api = server((call) => {
      if (call.method !== 'POST') return json({ profile: 'p', now: 5, entries: [] })
      const keys = (call.body!.entries as { key: string }[]).map((e) => e.key)
      const bad = keys.flatMap((key, index) => (key === 'mala' ? [index] : []))
      return bad.length > 0
        ? new Response(JSON.stringify({ error: 'invalid_entries', indexes: bad }), { status: 400 })
        : json({ stored: keys.length, skipped: 0, now: 5 })
    })
    const s = make(api.fetch)
    await started(s)
    for (const [i, key] of ['1', 'mala', '3'].entries()) tick(key, 100 + i)
    expect(await s.flush()).toBe('ok')
    expect(readQueue(window.localStorage)).toEqual([])
    const sent = api.calls.filter((call) => call.method === 'POST').at(-1)!
    expect((sent.body!.entries as { key: string }[]).map((e) => e.key)).toEqual(['1', '3'])
  })

  it('un 413 parte el envío en dos y todo acaba en el servidor', async () => {
    const api = server((call) => {
      if (call.method !== 'POST') return json({ profile: 'p', now: 5, entries: [] })
      const count = call.body!.entries.length
      return count > 1
        ? new Response(JSON.stringify({ error: 'too_large' }), { status: 413 })
        : json({ stored: count, skipped: 0, now: 5 })
    })
    const s = make(api.fetch)
    await started(s)
    for (const [i, key] of ['1', '2', '3'].entries()) tick(key, 100 + i)
    expect(await s.flush()).toBe('ok')
    expect(readQueue(window.localStorage)).toEqual([])
    const stored = api.calls.filter((c) => c.method === 'POST' && c.body!.entries.length === 1)
    expect(stored.flatMap((c) => (c.body!.entries as { key: string }[]).map((e) => e.key))).toEqual(
      ['1', '2', '3'],
    )
  })

  it('un 413 profile_full para la sincronización: ni parte el envío ni reintenta, y la cola se queda (S3)', async () => {
    const api = server((call) =>
      call.method === 'POST'
        ? new Response(
            JSON.stringify({ error: 'profile_full', stored: 0, skipped: 3, limit: 20000 }),
            { status: 413 },
          )
        : json({ profile: 'p', now: 5, entries: [] }),
    )
    const s = make(api.fetch)
    await started(s)
    for (const [i, key] of ['1', '2', '3'].entries()) tick(key, 100 + i)
    expect(await s.flush()).toBe('stopped')
    expect(s.stopped).toBe(true)

    // Un solo POST con las tres: no se partió, y nada se suelta de la cola ni del navegador.
    const posts = api.calls.filter((call) => call.method === 'POST')
    expect(posts.map((call) => call.body!.entries.length)).toEqual([3])
    expect(readQueue(window.localStorage).map((e) => e.key)).toEqual(['1', '2', '3'])
    expect(Object.keys(readProgress(window.localStorage).quests)).toEqual(['1', '2', '3'])

    // Parada: otra marca ya no manda nada.
    tick('4', 200)
    await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS * 3)
    expect(api.calls.filter((call) => call.method === 'POST')).toHaveLength(1)
  })

  it('un 400 que no señala entradas no suelta la cola: para y la deja', async () => {
    const api = server((call) =>
      call.method === 'POST'
        ? new Response(JSON.stringify({ error: 'invalid_json' }), { status: 400 })
        : json({ profile: 'p', now: 5, entries: [] }),
    )
    const s = make(api.fetch)
    await started(s)
    for (const [i, key] of ['1', '2', '3'].entries()) tick(key, 100 + i)
    expect(await s.flush()).toBe('stopped')
    expect(readQueue(window.localStorage).map((e) => e.key)).toEqual(['1', '2', '3'])
  })
})

describe('lo que se marcó sin sincronizador', () => {
  it('al arrancar apunta y envía lo del navegador que nunca se apuntó', async () => {
    const local = emptyProgress()
    local.souls['62'] = 1000
    writeProgress(window.localStorage, local)
    const api = okServer()
    await started(make(api.fetch))
    const posts = api.calls.filter((call) => call.method === 'POST')
    expect(posts.flatMap((call) => call.body!.entries)).toEqual([
      { kind: 'soul', key: '62', at: 1000 },
    ])
    expect(readQueue(window.localStorage)).toEqual([])
  })

  it('al arrancar otra vez no reenvía lo que ya se apuntó', async () => {
    const local = emptyProgress()
    local.souls['62'] = 1000
    writeProgress(window.localStorage, local)
    await started(make(okServer().fetch))
    sync!.stop()
    const api = okServer()
    await started(make(api.fetch))
    expect(api.calls.filter((call) => call.method === 'POST')).toEqual([])
  })

  it('lo marcado después de lo ya apuntado sí sale al arrancar', async () => {
    const local = emptyProgress()
    local.souls['62'] = 1000
    writeProgress(window.localStorage, local)
    await started(make(okServer().fetch))
    sync!.stop()
    const later = readProgress(window.localStorage)
    later.souls['63'] = 2000
    writeProgress(window.localStorage, later)
    const api = okServer()
    await started(make(api.fetch))
    const sent = api.calls.filter((call) => call.method === 'POST').flatMap((c) => c.body!.entries)
    expect(sent).toEqual([{ kind: 'soul', key: '63', at: 2000 }])
  })
})

describe('capturedAt y lo traído', () => {
  it('traer no da por apuntado lo que otra pestaña sin sincronizador escribió', async () => {
    const api = server((call) =>
      call.method === 'POST'
        ? json({ stored: call.body?.entries.length ?? 0, skipped: 0, now: 5 })
        : json({ profile: 'p', now: 5, entries: [{ kind: 'soul', key: '70', at: 5000 }] }),
    )
    const s = make(api.fetch)
    await started(s)
    // Otra pestaña, sin sincronizador, guarda directamente en localStorage.
    const other = readProgress(window.localStorage)
    other.souls['62'] = 1000
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(other))
    expect(await s.pull()).toBe('ok')
    // Al arrancar otra vez (o al cerrar sesión) sale: traer no lo dio por enviado.
    s.stop()
    api.calls.length = 0
    await started(make(api.fetch))
    const sent = api.calls.filter((c) => c.method === 'POST').flatMap((c) => c.body!.entries)
    expect(sent).toContainEqual({ kind: 'soul', key: '62', at: 1000 })
  })
})

describe('traer lo del servidor', () => {
  it('al arrancar trae todo y lo mezcla con lo local: gana lo más reciente', async () => {
    const local = emptyProgress()
    local.quests['1'] = { o: 'done', at: 100 }
    local.quests['2'] = { o: 'done', at: 500 }
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(local))
    const api = server(() =>
      json({
        profile: 'p',
        now: 5_000_000,
        entries: [
          { kind: 'quest', key: '1', at: 200, removed: true },
          { kind: 'quest', key: '2', at: 300, removed: true },
          { kind: 'soul', key: '62', at: 50 },
        ],
      }),
    )
    const heard = vi.fn()
    const stop = onProgressChange(heard)
    await started(make(api.fetch))
    expect(api.calls[0]!.url).toBe('/api/progress')
    const merged = parseProgress(window.localStorage.getItem(PROGRESS_KEY))
    expect(merged.quests['1']).toBeUndefined()
    expect(merged.quests['2']).toEqual({ o: 'done', at: 500 })
    expect(merged.souls['62']).toBe(50)
    // Lo traído no se vuelve a enviar y la checklist abierta se repinta.
    expect(readQueue(window.localStorage)).toEqual([])
    expect(heard).toHaveBeenCalledTimes(1)
    stop()
  })

  it('lo que una isla apunta al enterarse de lo traído sí entra en la cola', async () => {
    const api = server(() =>
      json({ profile: 'p', now: 5_000, entries: [{ kind: 'soul', key: '62', at: 50 }] }),
    )
    // Como una checklist que marca los pasos que lo traído deja terminados.
    const stop = onProgressChange(() => {
      updateProgress(window.localStorage, (p) => (p.souls['63'] ? p : setSoul(p, 63, true, 100)))
    })
    await started(make(api.fetch))
    stop()
    expect(readQueue(window.localStorage).map(({ key }) => key)).toEqual(['63'])
  })

  it('al volver a la pestaña pide solo lo posterior a la última respuesta', async () => {
    const api = okServer()
    await started(make(api.fetch))
    api.calls.length = 0
    document.dispatchEvent(new Event('visibilitychange'))
    await advance(0)
    const get = api.calls.find((c) => c.method === 'GET')!
    expect(get.url).toBe(`/api/progress?since=${5_000_000 - 5 * 60_000}`)
  })

  it('un 401 al traer también para la sincronización', async () => {
    const api = server(() => new Response(null, { status: 401 }))
    const s = make(api.fetch)
    await started(s)
    expect(s.stopped).toBe(true)
    expect(window.localStorage.getItem(STATE_KEY)).toBeNull()
  })
})

describe('un solo envío entre pestañas', () => {
  it('con Web Locks, quien no tiene el candado no envía y lo deja a la otra', async () => {
    const held = new Set<string>()
    const locks = {
      request: async (
        name: string,
        options: { ifAvailable?: boolean },
        run: (lock: object | null) => Promise<unknown>,
      ) => {
        if (held.has(name) && options.ifAvailable) return run(null)
        held.add(name)
        try {
          return await run({})
        } finally {
          held.delete(name)
        }
      },
    } as unknown as LockManager
    const api = okServer()
    const s = make(api.fetch, { locks })
    await started(s)
    tick('1', 100)
    held.add('ta-web:progress-sync') // otra pestaña está enviando
    expect(await s.flush()).toBe('busy')
    expect(api.calls.filter((c) => c.method === 'POST')).toEqual([])
    held.clear()
    expect(await s.flush()).toBe('ok')
    expect(api.calls.filter((c) => c.method === 'POST')).toHaveLength(1)
  })

  describe('otra pestaña que apunta a la vez pisa la cola', () => {
    const posts = (api: ReturnType<typeof server>) =>
      api.calls.filter((c) => c.method === 'POST').map((c) => c.body?.entries)
    /** Lo que deja otra pestaña que no vio lo que esta apuntó. */
    const overwrite = () =>
      localStorage.setItem(
        QUEUE_KEY,
        JSON.stringify({ v: 1, e: [{ kind: 'prereq', key: '7:de-otra', at: 101 }] }),
      )

    it('lo de las dos llega a la cuenta, y una sola vez', async () => {
      const api = okServer()
      const s = make(api.fetch)
      await started(s)
      tick('1', 100)
      overwrite()
      expect(s.unsaved).toMatchObject([{ key: '1' }])
      await advance(FLUSH_DELAY_MS)
      expect(posts(api)).toMatchObject([[{ key: '1' }, { key: '7:de-otra' }]])
      expect(readQueue(localStorage)).toEqual([])
      expect(s.unsaved).toEqual([])
      await advance(FLUSH_DELAY_MS * 3)
      expect(posts(api)).toHaveLength(1)
    })

    it('si la otra está enviando, lo intenta después', async () => {
      const api = okServer()
      let busy = true
      const locks = {
        request: (_name: string, _options: object, run: (lock: object | null) => unknown) =>
          Promise.resolve(run(busy ? null : {})),
      } as unknown as LockManager
      await started(make(api.fetch, { locks }))
      tick('1', 100)
      overwrite()
      await advance(FLUSH_DELAY_MS)
      expect(posts(api)).toEqual([])
      busy = false
      await advance(FLUSH_DELAY_MS)
      expect(posts(api)).toMatchObject([[{ key: '1' }, { key: '7:de-otra' }]])
    })

    it('si la otra cambió de personaje o cerró sesión, ya no se envía', async () => {
      for (const state of [{ v: 1, profile: 'kiwi' }, null]) {
        localStorage.clear()
        localStorage.setItem(STATE_KEY, JSON.stringify({ v: 1, profile: 'lin' }))
        const api = okServer()
        const s = make(api.fetch)
        await started(s)
        tick('1', 100)
        localStorage.removeItem(QUEUE_KEY)
        if (state) localStorage.setItem(STATE_KEY, JSON.stringify(state))
        else localStorage.removeItem(STATE_KEY)
        expect(s.unsaved).toEqual([])
        await advance(FLUSH_DELAY_MS * 2)
        expect(posts(api)).toEqual([])
        s.stop()
      }
    })
  })

  it('sin Web Locks, el préstamo en localStorage deja pasar a una pestaña sola y se suelta', async () => {
    const api = okServer()
    const s = make(api.fetch, { tabId: 'a' })
    await started(s)
    tick('1', 100)
    window.localStorage.setItem(
      'ta-web:progress-sync-lock',
      JSON.stringify({ id: 'b', until: Date.now() + 10_000 }),
    )
    expect(await s.flush()).toBe('busy')
    expect(api.calls.filter((c) => c.method === 'POST')).toEqual([])
    // El préstamo de la otra pestaña caduca (se cayó sin soltarlo).
    await advance(10_001)
    expect(await s.flush()).toBe('ok')
    expect(api.calls.filter((c) => c.method === 'POST')).toHaveLength(1)
    expect(window.localStorage.getItem('ta-web:progress-sync-lock')).toBeNull()
  })
})

describe('el personaje atado (PREM-1)', () => {
  it('envía y trae con el personaje que este navegador tiene atado', async () => {
    window.localStorage.setItem(STATE_KEY, JSON.stringify({ v: 1, profile: 'kiwi' }))
    const api = okServer()
    await started(make(api.fetch))
    expect(api.calls[0]!.url).toBe('/api/progress?profile=kiwi')
    tick('1203', 100)
    await advance(FLUSH_DELAY_MS)
    const post = api.calls.find((call) => call.method === 'POST')!
    expect(post.body).toMatchObject({ profile: 'kiwi', entries: [{ kind: 'quest', key: '1203' }] })
    await sync!.pull(4_000)
    expect(api.calls.at(-1)!.url).toBe('/api/progress?profile=kiwi&since=4000')
  })

  it('sin personaje atado, ni lo nombra (el servidor usa el principal)', async () => {
    const api = okServer()
    await started(make(api.fetch))
    tick('1203', 100)
    await advance(FLUSH_DELAY_MS)
    expect(api.calls[0]!.url).toBe('/api/progress')
    expect(api.calls.find((call) => call.method === 'POST')!.body).not.toHaveProperty('profile')
  })

  it('un 403 profile_read_only suelta lo enviado y sigue: ese personaje no guarda nada sin Premium', async () => {
    window.localStorage.setItem(STATE_KEY, JSON.stringify({ v: 1, profile: 'kiwi' }))
    const api = server((call) =>
      call.method === 'POST'
        ? json({ error: 'profile_read_only' }, { status: 403 })
        : json({ profile: 'kiwi', now: 5_000_000, entries: [] }),
    )
    const s = make(api.fetch)
    await started(s)
    tick('1203', 100)
    expect(await s.flush()).toBe('ok')
    expect(readQueue(window.localStorage)).toEqual([])
    expect(s.stopped).toBe(false)
  })
})

it.each(['stop', 'profile'])('ignora una descarga anterior al cambio: %s', async (reason) => {
  const storage = window.localStorage
  storage.setItem(STATE_KEY, JSON.stringify({ v: 1, profile: 'lin' }))
  let finish!: (response: Response) => void
  const pending = new Promise<Response>((resolve) => {
    finish = resolve
  })
  const s = make(server(() => pending).fetch)
  const pull = s.pull()
  if (reason === 'stop') s.stop()
  else storage.setItem(STATE_KEY, JSON.stringify({ v: 1, profile: 'kiwi' }))
  tick('77', 100)
  const before = readProgress(storage)
  finish(
    json({
      profile: 'lin',
      now: 9000,
      entries: [{ kind: 'quest', key: '1', at: 300, value: { o: 'done' } }],
    }),
  )
  expect(await pull).toBe('stopped')
  expect(readProgress(storage)).toEqual(before)
  expect(readQueue(storage)).toEqual([])
})

describe('la importación que se puede deshacer (UX-02)', () => {
  const importId = '0f8b1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d'

  it('con un lote apuntado, lo envía con `import` y lo olvida cuando la cola se vacía', async () => {
    window.localStorage.setItem(STATE_KEY, JSON.stringify({ v: 1, profile: 'kiwi', importId }))
    const api = okServer()
    const s = make(api.fetch)
    await started(s)
    tick('1203', 100)
    expect(await s.flush()).toBe('ok')
    const post = api.calls.find((call) => call.method === 'POST')!
    expect(post.body).toMatchObject({ profile: 'kiwi', import: importId })
    expect(readState(window.localStorage)).not.toHaveProperty('importId')
    expect(readState(window.localStorage).profile).toBe('kiwi')
  })

  it('con la cola vacía, un envío no olvida el lote: todavía no subió nada suyo', async () => {
    window.localStorage.setItem(STATE_KEY, JSON.stringify({ v: 1, profile: 'kiwi', importId }))
    const s = make(okServer().fetch)
    await started(s)
    expect(await s.flush()).toBe('ok')
    expect(readState(window.localStorage).importId).toBe(importId)
  })

  it('si el envío falla a medias, el lote sigue apuntado para el reintento', async () => {
    window.localStorage.setItem(STATE_KEY, JSON.stringify({ v: 1, profile: 'kiwi', importId }))
    const api = server((call) =>
      call.method === 'POST'
        ? new Response(null, { status: 500 })
        : json({ profile: 'kiwi', now: 5_000_000, entries: [] }),
    )
    const s = make(api.fetch)
    await started(s)
    tick('1203', 100)
    expect(await s.flush()).not.toBe('ok')
    expect(readQueue(window.localStorage)).not.toEqual([])
    expect(readState(window.localStorage).importId).toBe(importId)
    s.stop()
  })

  it('un 400 invalid_import no para la sincronización: suelta el lote y envía lo mismo sin él', async () => {
    window.localStorage.setItem(STATE_KEY, JSON.stringify({ v: 1, profile: 'kiwi', importId }))
    const api = server((call) => {
      if (call.method !== 'POST') return json({ profile: 'kiwi', now: 5_000_000, entries: [] })
      return 'import' in (call.body ?? {})
        ? json({ error: 'invalid_import' }, { status: 400 })
        : json({ stored: call.body?.entries.length ?? 0, skipped: 0, now: 5_000_000 })
    })
    const s = make(api.fetch)
    await started(s)
    tick('1203', 100)
    expect(await s.flush()).toBe('ok')
    const posts = api.calls.filter((call) => call.method === 'POST')
    expect(posts).toHaveLength(2)
    expect(posts[1]!.body).not.toHaveProperty('import')
    expect(posts[1]!.body).toMatchObject({ entries: [{ kind: 'quest', key: '1203' }] })
    expect(readQueue(window.localStorage)).toEqual([])
    expect(readState(window.localStorage)).not.toHaveProperty('importId')
    expect(s.stopped).toBe(false)
  })

  it('si no puede olvidar el lote (localStorage lleno), reenvía sin él una sola vez', async () => {
    window.localStorage.setItem(STATE_KEY, JSON.stringify({ v: 1, profile: 'kiwi', importId }))
    let withImport = 0
    const api = server((call) => {
      if (call.method !== 'POST') return json({ profile: 'kiwi', now: 5_000_000, entries: [] })
      if (!('import' in (call.body ?? {}))) {
        return json({ stored: call.body?.entries.length ?? 0, skipped: 0, now: 5_000_000 })
      }
      // Un tope para la prueba: sin el arreglo, el reenvío con el lote no acabaría nunca.
      withImport += 1
      return withImport > 3
        ? new Response(null, { status: 500 })
        : json({ error: 'invalid_import' }, { status: 400 })
    })
    let full = false
    const local = window.localStorage
    const storage = {
      getItem: (key: string) => local.getItem(key),
      removeItem: (key: string) => local.removeItem(key),
      setItem: (key: string, value: string) => {
        if (full && key === STATE_KEY) throw new DOMException('lleno', 'QuotaExceededError')
        local.setItem(key, value)
      },
    }
    const s = make(api.fetch, { storage })
    await started(s)
    enqueue(window.localStorage, [{ kind: 'quest', key: '1203', at: 100, value: { o: 'done' } }])
    full = true
    expect(await s.flush()).toBe('ok')
    full = false
    expect(withImport).toBe(1)
    expect(readQueue(window.localStorage)).toEqual([])
    s.stop()
  })

  it('sin lote apuntado, un 400 invalid_import sigue parando como cualquier otro 400', async () => {
    const api = server((call) =>
      call.method === 'POST'
        ? json({ error: 'invalid_import' }, { status: 400 })
        : json({ profile: 'p', now: 5_000_000, entries: [] }),
    )
    const s = make(api.fetch)
    await started(s)
    tick('1203', 100)
    expect(await s.flush()).toBe('stopped')
    expect(readQueue(window.localStorage)).toHaveLength(1)
  })
})
