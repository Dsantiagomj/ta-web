// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'

import { followProgress } from '@/lib/checklists/progress/follow'
import {
  emptyProgress,
  PROGRESS_KEY,
  readProgress,
  writeProgress,
} from '@/lib/checklists/progress/store'
import { undoTo } from '@/lib/checklists/progress/undo'
import type { SyncEntry } from '@/lib/progress-sync/entries'
import { GUEST_KEY, restoreGuest } from '@/lib/progress-sync/guest'
import { beginImport } from '@/lib/progress-sync/import'
import { QUEUE_KEY, readQueue, readState, STATE_KEY } from '@/lib/progress-sync/queue'
import { beforeSignOut } from '@/lib/progress-sync/signout'
import { captureUnsent, createSync, sendAll, type Sync } from '@/lib/progress-sync/sync'
import type { FetchLike } from '@/lib/progress-sync/transport'

vi.mock('@/lib/offline/start', () => ({ forgetThisDevice: vi.fn(async () => {}) }))
vi.mock('@/lib/site/me', () => ({ getMe: async () => null }))

// Con el navegador lleno, la cola de lo que falta por enviar puede no caber. Lo que no cupo se
// envía desde la pestaña, y solo cuenta como apuntado si la cola se guardó: si no, cerrar sesión
// vería la cola vacía y borraría un progreso que el servidor nunca recibió.

/** localStorage, con las claves de `full` sin sitio para nada más. */
const limited = (full: Set<string>) => ({
  getItem: (key: string) => localStorage.getItem(key),
  setItem: (key: string, value: string) => {
    if (full.has(key)) throw new DOMException('lleno', 'QuotaExceededError')
    localStorage.setItem(key, value)
  },
  removeItem: (key: string) => localStorage.removeItem(key),
})
type Limited = ReturnType<typeof limited>

type Sent = { entries: SyncEntry[]; profile?: string; import?: string }

/** La cuenta: de cada clave guarda lo más reciente, o no contesta si está `down`. */
function server(initial: SyncEntry[] = []) {
  const stored = new Map(initial.map((entry) => [entry.key, entry]))
  const net: {
    down: boolean
    /** Otra respuesta a un envío, antes de guardarlo. */
    answer?: (body: Sent) => Response | undefined
  } = { down: false }
  const fetch: FetchLike = async (url, init) => {
    if (net.down) throw new TypeError('Failed to fetch')
    if (url.endsWith('/imports')) return Response.json({ id: 'imp-1', profile: 'p' })
    if (init?.method !== 'POST') return Response.json({ now: 1000, entries: [...stored.values()] })
    const body = JSON.parse(String(init.body)) as Sent
    const answer = net.answer?.(body)
    if (answer) return answer
    for (const entry of body.entries) {
      if (entry.at >= (stored.get(entry.key)?.at ?? 0)) stored.set(entry.key, entry)
    }
    return Response.json({ now: 1000 })
  }
  return {
    net,
    fetch,
    keys: () => [...stored.keys()].sort(),
    entry: (key: string) => stored.get(key),
  }
}
const done = (id: string, at: number, base = emptyProgress()) => ({
  ...base,
  quests: { ...base.quests, [id]: { o: 'done' as const, at } },
})
const mark = (storage: Limited, id: string, at: number) =>
  writeProgress(storage, done(id, at, readProgress(storage)))
const marked = () => Object.keys(readProgress(localStorage).quests).sort()
const queued = () =>
  readQueue(localStorage)
    .map((entry) => entry.key)
    .sort()
const settle = () => new Promise((resolve) => setTimeout(resolve, 5))
const state = (more = {}) =>
  localStorage.setItem(STATE_KEY, JSON.stringify({ v: 1, profile: 'p', ...more }))

beforeEach(() => {
  localStorage.clear()
  state()
})

describe('con el navegador lleno', () => {
  const start = async (full: Set<string>, account = server()) => {
    const storage = limited(full)
    const sync = createSync({ storage, fetch: account.fetch, locks: null })
    sync.start()
    onTestFinished(() => sync.stop())
    await settle()
    return { storage, sync, account }
  }

  it('lo que no cabe en la cola no cuenta como apuntado y entra cuando hay sitio', () => {
    const full = new Set([QUEUE_KEY])
    const storage = limited(full)
    mark(storage, '1203', 100)
    expect(captureUnsent(storage).map((entry) => entry.key)).toEqual(['1203'])
    expect(readState(storage).capturedAt).toBeUndefined()
    full.clear()
    expect(captureUnsent(storage)).toEqual([])
    expect(queued()).toEqual(['1203'])
    expect(readState(storage).capturedAt).toBe(100)
  })

  it('lo que no cupo se envía igual con el siguiente envío', async () => {
    const { storage, sync, account } = await start(new Set([QUEUE_KEY]))
    mark(storage, '1203', 100)
    expect(queued()).toEqual([])
    expect(await sync.flush()).toBe('ok')
    expect(account.keys()).toEqual(['1203'])
    expect(sync.unsaved).toEqual([])
    sync.stop()
  })

  describe('una marca que no se pudo ni guardar, pero se ve hecha', () => {
    const click = async (full = new Set([PROGRESS_KEY])) => {
      const { storage, sync, account } = await start(full)
      const view = followProgress(storage, () => {}, { keepUnsaved: true })
      onTestFinished(() => view.stop())
      expect(view.update((p) => done('1203', 100, p))).toBe(false)
      expect(marked()).toEqual([])
      return { storage, sync, account, view }
    }

    it.each([
      ['cabe en la cola', [PROGRESS_KEY]],
      ['no cabe en ningún sitio', [PROGRESS_KEY, QUEUE_KEY]],
    ])('llega a la cuenta al cerrar sesión: %s', async (_, keys) => {
      const { storage, sync, account } = await click(new Set(keys))
      expect(await beforeSignOut({ storage, sync, fetch: account.fetch })).toBe(true)
      expect(account.keys()).toEqual(['1203'])
    })

    it('sin red no deja salir, y sigue pendiente', async () => {
      const { storage, sync, account } = await click(new Set([PROGRESS_KEY, QUEUE_KEY]))
      account.net.down = true
      expect(await beforeSignOut({ storage, sync, fetch: account.fetch })).toBe(false)
      expect(sync.unsaved.map((entry) => entry.key)).toEqual(['1203'])
    })

    it('desmarcada después, también se desmarca en la cuenta', async () => {
      const { sync, account, view } = await click()
      expect(await sync.flush({ wait: true })).toBe('ok')
      view.update((p) => undoTo(p, emptyProgress(), 200))
      expect(await sync.flush({ wait: true })).toBe('ok')
      expect(account.entry('1203')).toMatchObject({ at: 200, removed: true })
    })

    it('desmarcar lo que sí cupo gana a lo guardado, aunque no quepa', async () => {
      const full = new Set([QUEUE_KEY])
      const { storage, sync, account } = await start(full)
      const view = followProgress(storage, () => {}, { keepUnsaved: true })
      onTestFinished(() => view.stop())
      expect(view.update((p) => done('1203', 100, p))).toBe(true)
      full.add(PROGRESS_KEY)
      expect(view.update((p) => undoTo(p, emptyProgress(), 200))).toBe(false)
      expect(await beforeSignOut({ storage, sync, fetch: account.fetch })).toBe(true)
      expect(account.entry('1203')).toMatchObject({ at: 200, removed: true })
    })

    it('en la cola gana lo más reciente, aunque el estado no se pudiera escribir', async () => {
      const full = new Set([STATE_KEY])
      const { storage, sync, account } = await start(full)
      const view = followProgress(storage, () => {}, { keepUnsaved: true })
      onTestFinished(() => view.stop())
      view.update((p) => done('1203', 100, p))
      full.add(PROGRESS_KEY)
      view.update((p) => undoTo(p, emptyProgress(), 200))
      expect(await beforeSignOut({ storage, sync, fetch: account.fetch })).toBe(true)
      expect(account.entry('1203')).toMatchObject({ at: 200, removed: true })
    })

    it('desmarcada sin sitio, «Importarlo y salir» no devuelve la marca guardada', async () => {
      const full = new Set<string>()
      const { storage, sync, account } = await start(full)
      storage.setItem(PROGRESS_KEY, JSON.stringify(done('1203', 100)))
      state({ leftOut: true })
      const view = followProgress(storage, () => {}, { keepUnsaved: true })
      onTestFinished(() => view.stop())
      full.add(PROGRESS_KEY)
      account.net.down = true
      view.update((p) => undoTo(p, emptyProgress(), 500))
      await sync.flush({ wait: true })
      account.net.down = false
      const ask = async () => 'import' as const
      expect(await beforeSignOut({ storage, sync, fetch: account.fetch, ask })).toBe(true)
      expect(account.entry('1203')).toMatchObject({ at: 500, removed: true })
    })

    it.each([
      ['en la cola', []],
      ['sin sitio en ella', [QUEUE_KEY]],
    ])('con el reloj hacia atrás se envía lo último que se marcó: %s', async (_, keys) => {
      const { storage, sync, account } = await start(new Set(keys))
      mark(storage, '1203', 1000)
      writeProgress(storage, undoTo(readProgress(storage), emptyProgress(), 500))
      expect(await sync.flush({ wait: true })).toBe('ok')
      expect(account.entry('1203')).toMatchObject({ at: 500, removed: true })
    })

    // El candado de Web Locks contesta más tarde, y al cerrar la página ya no hay más tarde.
    const never = { request: () => new Promise(() => {}) } as unknown as LockManager
    const closing = async (more = {}) => {
      state(more)
      const storage = limited(new Set([PROGRESS_KEY, QUEUE_KEY]))
      const account = server()
      const sync = createSync({ storage, fetch: account.fetch, locks: never })
      sync.start()
      const view = followProgress(storage, () => {}, { keepUnsaved: true })
      onTestFinished(() => (sync.stop(), view.stop()))
      view.update((p) => done('1203', 100, p))
      return account
    }

    it.each(['pagehide', 'visibilitychange'])(
      'al cerrar la página sale en ese momento, sin esperar turno: %s',
      async (event) => {
        const account = await closing()
        vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
        onTestFinished(() => void vi.restoreAllMocks())
        ;(event === 'pagehide' ? window : document).dispatchEvent(new Event(event))
        expect(account.entry('1203')).toMatchObject({ at: 100 })
      },
    )

    it('si otra pestaña cambia de personaje mientras sale, el reenvío va al de antes', async () => {
      const account = await closing({ importId: 'imp-1' })
      const bodies: Sent[] = []
      account.net.answer = (body) => {
        bodies.push(body)
        if (!body.import) return undefined
        state({ profile: 'otro', importId: 'imp-2' })
        return Response.json({ error: 'invalid_import' }, { status: 400 })
      }
      window.dispatchEvent(new Event('pagehide'))
      await settle()
      expect(bodies).toEqual([
        expect.objectContaining({ profile: 'p', import: 'imp-1' }),
        expect.objectContaining({ profile: 'p' }),
      ])
      expect(bodies[1].import).toBeUndefined()
      expect(readState(localStorage)).toMatchObject({ profile: 'otro', importId: 'imp-2' })
    })

    it('si el servidor pidió esperar, al cerrar no insiste', async () => {
      const account = await closing({ retryAt: Date.now() + 60_000 })
      window.dispatchEvent(new Event('pagehide'))
      expect(account.keys()).toEqual([])
    })

    it('con el reloj hacia atrás, cerrar sesión deja en la cuenta lo último que se marcó', async () => {
      // En cada uno de los tres clics, la cola y el progreso caben o no.
      for (let queueFull = 0; queueFull < 8; queueFull += 1) {
        for (let progressFull = 0; progressFull < 8; progressFull += 1) {
          localStorage.clear()
          state()
          const full = new Set<string>()
          const { storage, sync, account } = await start(full)
          const view = followProgress(storage, () => {}, { keepUnsaved: true })
          for (const [i, now] of [1000, 900, 800].entries()) {
            full.clear()
            if (queueFull & (1 << i)) full.add(QUEUE_KEY)
            if (progressFull & (1 << i)) full.add(PROGRESS_KEY)
            vi.spyOn(Date, 'now').mockReturnValue(now)
            view.update((p, at = now) =>
              p.quests['1']
                ? undoTo(p, emptyProgress(), at)
                : done('1', at, { ...p, gone: undefined }),
            )
          }
          vi.restoreAllMocks()
          await beforeSignOut({ storage, sync, fetch: account.fetch })
          view.stop()
          sync.stop()
          const last = account.entry('1')
          expect({ queueFull, progressFull, o: last?.value }).toEqual({
            queueFull,
            progressFull,
            o: { o: 'done' },
          })
        }
      }
    })

    it('si otra pestaña cerró la sesión, ya no es de ninguna cuenta y no se envía', async () => {
      const { sync, account, view } = await click(new Set([PROGRESS_KEY]))
      expect(await sync.flush({ wait: true })).toBe('ok')
      localStorage.removeItem(STATE_KEY)
      view.update((p) => done('1204', 300, p))
      expect(await sync.flush({ wait: true })).toBe('ok')
      expect(account.keys()).toEqual(['1203'])
    })
  })

  it('sin red se queda pendiente, y entra en la cola con la siguiente marca que sí cabe', async () => {
    const full = new Set([QUEUE_KEY])
    const { storage, sync, account } = await start(full)
    account.net.down = true
    mark(storage, '1203', 100)
    expect(await sync.flush()).toBe('retry')
    full.clear()
    mark(storage, '1204', 200)
    expect(queued()).toEqual(['1203', '1204'])
    sync.stop()
  })

  it('al volver a caber, entra también lo de una copia restaurada, con su hora antigua', async () => {
    state({ capturedAt: 1000 })
    const full = new Set([QUEUE_KEY])
    const { storage, sync } = await start(full)
    mark(storage, '1', 2000)
    full.clear()
    mark(storage, '2', 500)
    expect(queued()).toEqual(['1', '2'])
    sync.stop()
  })

  it('una marca nueva no vuelve a la antigua que se quedó sin sitio', async () => {
    const full = new Set([QUEUE_KEY])
    const { storage, sync } = await start(full)
    mark(storage, '1', 100)
    // Otra pestaña, ya con sitio, apuntó algo más reciente de la misma misión.
    localStorage.setItem(
      QUEUE_KEY,
      JSON.stringify({ v: 1, e: [{ kind: 'quest', key: '1', at: 300, removed: true }] }),
    )
    full.clear()
    mark(storage, '2', 400)
    expect(readQueue(storage).map(({ key, at }) => [key, at])).toEqual([
      ['1', 300],
      ['2', 400],
    ])
    sync.stop()
  })

  describe('lo que no cupo solo lo sabe la pestaña que lo marcó', () => {
    /** La pestaña A marca «1» sin sitio en la cola y se cierra sin poder enviarlo. */
    const leaveUnsent = async (at: number, before = {}) => {
      state(before)
      const { storage, sync, account } = await start(new Set([QUEUE_KEY]))
      account.net.down = true
      mark(storage, '1', at)
      expect(queued()).toEqual([])
      sync.stop()
      account.net.down = false
      return account
    }
    const other = async (account: ReturnType<typeof server>) => {
      const storage = limited(new Set())
      const sync = createSync({ storage, fetch: account.fetch, locks: null })
      return { storage, sync }
    }

    it('la marca siguiente de otra pestaña la apunta también', async () => {
      const full = new Set<string>()
      const { storage, account } = await start(full)
      const b = await start(new Set(), account)
      account.net.down = true
      full.add(QUEUE_KEY)
      // Cada pestaña solo oye lo suyo: aquí, su propio almacén.
      mark(storage, '1', 100)
      mark(b.storage, '2', 200)
      expect(queued()).toEqual(['1', '2'])
      expect(readState(localStorage).capturedAt).toBe(200)
    })

    it('y también si esa pestaña apunta algo antiguo junto a lo suyo que no cupo', async () => {
      const full = new Set<string>()
      const { storage, account } = await start(full)
      const fullB = new Set<string>()
      const b = await start(fullB, account)
      account.net.down = true
      full.add(QUEUE_KEY)
      fullB.add(QUEUE_KEY)
      mark(storage, '1', 200)
      mark(b.storage, '2', 300)
      expect(queued()).toEqual([])
      fullB.clear()
      // Una copia restaurada en B, con su hora antigua: `capturedAt` sube hasta el 300 de «2».
      mark(b.storage, '3', 50)
      expect(queued()).toEqual(['1', '2', '3'])
    })

    it('si otra pestaña cierra sesión, sale antes de borrarla', async () => {
      const full = new Set<string>()
      const { storage, account } = await start(full)
      const b = await start(new Set(), account)
      full.add(QUEUE_KEY)
      mark(storage, '1', 100)
      mark(b.storage, '2', 200)
      expect(await beforeSignOut({ storage: b.storage, sync: b.sync, fetch: account.fetch })).toBe(
        true,
      )
      expect(account.keys()).toEqual(['1', '2'])
    })

    it('una copia restaurada, con horas antiguas, se envía al volver a cargar', async () => {
      const account = await leaveUnsent(500, { capturedAt: 1000 })
      const { storage, sync } = await other(account)
      expect(await beforeSignOut({ storage, sync, fetch: account.fetch })).toBe(true)
      expect(account.keys()).toEqual(['1'])
    })

    it('si otra pestaña cambia de personaje, antes se envía al que se deja', async () => {
      const full = new Set<string>()
      const { storage, account } = await start(full)
      const b = await start(new Set(), account)
      full.add(QUEUE_KEY)
      mark(storage, '1', 100)
      mark(b.storage, '2', 200)
      const sent = await sendAll(b.storage, b.sync, b.sync.unsaved)
      expect(sent.all).toBe(true)
      expect(account.keys()).toEqual(['1', '2'])
    })

    it('lo que se dejó fuera de la cuenta no se sube por eso', async () => {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(done('99', 800)))
      const account = await leaveUnsent(500, { capturedAt: 1000, leftOut: true })
      expect(readState(localStorage).capturedAt).toBe(1000)
      const { storage, sync } = await other(account)
      sync.start()
      await settle()
      expect(account.keys()).toEqual([])
      expect(storage.getItem(STATE_KEY)).toContain('leftOut')
      sync.stop()
    })
  })

  it('lo de una cuenta no pasa a la siguiente que entra en este navegador', async () => {
    const full = new Set([QUEUE_KEY])
    const { storage, sync, account } = await start(full)
    account.net.down = true
    mark(storage, '1', 100)
    full.clear()
    // Otra pestaña cerró la sesión: vuelve lo que se apartó al entrar.
    for (const key of [PROGRESS_KEY, QUEUE_KEY, STATE_KEY]) localStorage.removeItem(key)
    localStorage.setItem(GUEST_KEY, JSON.stringify(done('99', 50)))
    restoreGuest(localStorage)
    mark(storage, '3', 300)
    expect(queued()).toEqual(['3'])
    sync.stop()
  })

  describe('cerrar sesión', () => {
    const leave = (storage: Limited, sync: Sync, fetch: FetchLike, more = {}) =>
      beforeSignOut({ storage, sync, fetch, ...more })

    it('envía lo que no cupo y solo entonces lo borra', async () => {
      const { storage, sync, account } = await start(new Set([QUEUE_KEY]))
      mark(storage, '1203', 100)
      expect(await leave(storage, sync, account.fetch)).toBe(true)
      expect(account.keys()).toEqual(['1203'])
      expect(localStorage.getItem(PROGRESS_KEY)).toBeNull()
    })

    it('si no se pudo enviar, no deja salir ni borra nada', async () => {
      const { storage, sync, account } = await start(new Set([QUEUE_KEY]))
      mark(storage, '1203', 100)
      account.net.down = true
      expect(await leave(storage, sync, account.fetch)).toBe(false)
      expect(marked()).toEqual(['1203'])
      sync.stop()
    })

    it('con la sesión caducada sale sin borrar lo que la cuenta no tiene', async () => {
      const storage = limited(new Set([QUEUE_KEY]))
      mark(storage, '1203', 100)
      const fetch = async () => new Response(null, { status: 401 })
      const sync = createSync({ storage, fetch, locks: null })
      expect(await leave(storage, sync, fetch)).toBe(true)
      expect(marked()).toEqual(['1203'])
    })

    it('si el navegador no deja leer el progreso, sale sin borrarlo', async () => {
      const storage = limited(new Set())
      mark(storage, '1203', 100)
      const blind = {
        ...storage,
        getItem: (key: string) => {
          if (key === PROGRESS_KEY) throw new DOMException('no', 'SecurityError')
          return storage.getItem(key)
        },
      }
      const { fetch } = server()
      const sync = createSync({ storage: blind, fetch, locks: null })
      expect(await leave(blind, sync, fetch)).toBe(true)
      expect(marked()).toEqual(['1203'])
    })

    it('una marca hecha mientras se envía también sale antes de borrar', async () => {
      const full = new Set<string>()
      const { storage, sync, account } = await start(full)
      mark(storage, '1203', 100)
      let late = true
      const flush = sync.flush.bind(sync)
      vi.spyOn(sync, 'flush').mockImplementation(async (options) => {
        const result = await flush(options)
        if (late) {
          late = false
          full.add(QUEUE_KEY)
          mark(storage, '1204', 200)
        }
        return result
      })
      expect(await leave(storage, sync, account.fetch)).toBe(true)
      expect(account.keys()).toEqual(['1203', '1204'])
      expect(localStorage.getItem(PROGRESS_KEY)).toBeNull()
    })

    it('lo que vino de la cuenta y no cabe en la cola no impide salir', async () => {
      const account = server(
        Array.from({ length: 200 }, (_, i) => ({
          kind: 'quest',
          key: String(i + 1),
          at: 100 + i,
          value: { o: 'done' },
        })),
      )
      const full = new Set<string>()
      const { storage, sync } = await start(full, account)
      expect(marked()).toHaveLength(200)
      full.add(QUEUE_KEY).add(STATE_KEY)
      expect(await leave(storage, sync, account.fetch)).toBe(true)
      expect(localStorage.getItem(PROGRESS_KEY)).toBeNull()
    })

    it('desde otra pestaña, la que no tuvo sitio ya envió lo suyo al cerrarse', async () => {
      const full = new Set<string>()
      const { storage, sync, account } = await start(full)
      const other = await start(new Set(), account)
      full.add(QUEUE_KEY)
      mark(storage, '1', 100)
      window.dispatchEvent(new Event('pagehide'))
      await settle()
      sync.stop()
      mark(other.storage, '2', 200)
      expect(await leave(other.storage, other.sync, account.fetch)).toBe(true)
      expect(account.keys()).toEqual(['1', '2'])
    })

    it('«Importarlo y salir» sube lo que no cupo en la cola antes de borrarlo', async () => {
      const storage = limited(new Set([QUEUE_KEY]))
      mark(storage, '1203', 100)
      // Lo que se dejó fuera al importar cuenta como ya visto: solo sale por esta respuesta.
      state({ leftOut: true, capturedAt: 100 })
      const account = server()
      const sync = createSync({ storage, fetch: account.fetch, locks: null })
      const ask = async () => 'import' as const
      account.net.down = true
      expect(await leave(storage, sync, account.fetch, { ask })).toBe(false)
      expect(marked()).toEqual(['1203'])
      account.net.down = false
      expect(await leave(storage, sync, account.fetch, { ask })).toBe(true)
      expect(account.keys()).toEqual(['1203'])
    })

    it('«Importarlo y salir» va en su importación aunque no haya sitio para apuntarla', async () => {
      const storage = limited(new Set([STATE_KEY, QUEUE_KEY]))
      mark(storage, '1203', 100)
      state({ leftOut: true, capturedAt: 100 })
      const account = server()
      const bodies: { import?: string; entries: SyncEntry[] }[] = []
      const fetch: FetchLike = (url, init) => {
        if (init?.method === 'POST' && !url.endsWith('/imports')) {
          bodies.push(JSON.parse(String(init.body)))
        }
        return account.fetch(url, init)
      }
      const sync = createSync({ storage, fetch, locks: null })
      const ask = async () => 'import' as const
      expect(await leave(storage, sync, fetch, { ask })).toBe(true)
      expect(account.keys()).toEqual(['1203'])
      expect(bodies.map((body) => body.import)).toEqual(['imp-1'])
      expect(localStorage.getItem(PROGRESS_KEY)).toBeNull()
    })

    it('y si no hay red, no borra nada ni deja en la cola algo que saldría fuera de ella', async () => {
      const storage = limited(new Set([STATE_KEY]))
      mark(storage, '1203', 100)
      state({ leftOut: true, capturedAt: 100 })
      const account = server()
      const bodies: { import?: string }[] = []
      let down = true
      const fetch: FetchLike = (url, init) => {
        if (url.endsWith('/imports')) return account.fetch(url, init)
        if (down) return Promise.reject(new TypeError('red'))
        bodies.push(JSON.parse(String(init?.body)))
        return account.fetch(url, init)
      }
      const sync = createSync({ storage, fetch, locks: null })
      const ask = async () => 'import' as const
      expect(await leave(storage, sync, fetch, { ask })).toBe(false)
      expect(marked()).toEqual(['1203'])
      expect(queued()).toEqual([])
      // El reintento de fondo también va en ella; lo de después, ya no.
      down = false
      expect(await sync.flush()).toBe('ok')
      expect(await sync.flush({ extra: [{ kind: 'quest', key: '7', at: 900 }] })).toBe('ok')
      expect(bodies.map((body) => body.import)).toEqual(['imp-1', undefined])
      sync.stop()
    })
  })

  describe('reintentar «Importarlo y salir»', () => {
    /** Falla, sin sitio en `full`; cada intento empieza su importación. */
    const failOnce = async (full = new Set([STATE_KEY])) => {
      const storage = limited(full)
      mark(storage, '1203', 100)
      state({ leftOut: true, capturedAt: 100 })
      const account = server()
      const bodies: { import?: string; entries: SyncEntry[] }[] = []
      const net = { down: true, imports: 0 }
      const fetch: FetchLike = async (url, init) => {
        if (url.endsWith('/imports')) {
          return Response.json({ id: `imp-${(net.imports += 1)}`, profile: 'p' })
        }
        if (net.down) throw new TypeError('red')
        if (init?.method === 'POST') bodies.push(JSON.parse(String(init.body)))
        return account.fetch(url, init)
      }
      const sync = createSync({ storage, fetch, locks: null })
      onTestFinished(() => sync.stop())
      const again = () =>
        beforeSignOut({ storage, sync, fetch, ask: async () => 'import' as const })
      expect(await again()).toBe(false)
      const sent = () => bodies.map((b) => [b.import, b.entries.map((e) => e.key).join()])
      // Otra pestaña del mismo navegador, con sitio.
      const other = limited(new Set())
      const otherSync = createSync({ storage: other, fetch, locks: null })
      onTestFinished(() => otherSync.stop())
      return { full, storage, sync, net, bodies, again, sent, other, otherSync }
    }

    it('con sitio, si otra pestaña ya la envió, lo de después no va en ella', async () => {
      const { storage, sync, net, sent, otherSync } = await failOnce(new Set())
      sync.start()
      await settle()
      net.down = false
      expect(await otherSync.flush({ wait: true })).toBe('ok')
      mark(storage, '7', 900)
      expect(await sync.flush({ wait: true })).toBe('ok')
      expect(sent()).toEqual([
        ['imp-1', '1203'],
        [undefined, '7'],
      ])
    })

    it.each([
      ['ni en la cola ni en el estado', [STATE_KEY, QUEUE_KEY]],
      ['solo en la cola', [QUEUE_KEY]],
    ])('sin sitio %s, lo importado va en ella aunque otra pestaña envíe antes', async (_, keys) => {
      const { full, storage, sync, net, sent, other, otherSync } = await failOnce(new Set(keys))
      sync.start()
      await settle()
      full.delete(STATE_KEY)
      mark(storage, '7', 900)
      // Lo que no llegó a la cola no deja su importación apuntada para lo de las demás.
      if (keys.length === 2) expect(readState(localStorage).importId).toBeUndefined()
      net.down = false
      otherSync.start()
      await settle()
      mark(other, '8', 950)
      expect(await otherSync.flush({ wait: true })).toBe('ok')
      expect(await sync.flush({ wait: true })).toBe('ok')
      const imported = sent().filter(([, keysSent]) => keysSent!.includes('1203'))
      expect(imported.length).toBeGreaterThan(0)
      expect(imported.at(-1)![0]).toBe('imp-1')
    })

    it('no pisa la importación que otra pestaña tiene a medias', async () => {
      const { full, storage, sync } = await failOnce()
      sync.start()
      await settle()
      full.clear()
      state({ leftOut: true, capturedAt: 100, importId: 'otra' })
      mark(storage, '7', 900)
      expect(readState(localStorage).importId).toBe('otra')
    })

    it('lo que se marca después no lleva a la cola lo importado sin su importación', async () => {
      const { storage, sync } = await failOnce()
      sync.start()
      await settle()
      mark(storage, '7', 900)
      expect(queued()).toEqual([])
    })

    it('con sitio otra vez, la cola y la importación quedan apuntadas juntas', async () => {
      const { full, storage, sync } = await failOnce()
      sync.start()
      await settle()
      full.clear()
      mark(storage, '7', 900)
      expect(queued()).toEqual(['1203', '7'])
      expect(readState(localStorage).importId).toBe('imp-1')
    })

    it('va en la importación del último intento, no en la del que falló', async () => {
      const { full, net, bodies, again } = await failOnce()
      full.clear()
      net.down = false
      expect(await again()).toBe(true)
      expect(bodies.map((body) => body.import)).toEqual(['imp-2'])
    })
  })

  it('importar no empieza si lo elegido no cabe en la cola, y lo anterior sigue como estaba', () => {
    const storage = limited(new Set([QUEUE_KEY]))
    const before = localStorage.getItem(STATE_KEY)
    const sync = { start: vi.fn() } as unknown as Sync
    const entry = { kind: 'quest', key: '1203', at: 100, value: { o: 'done' } } as const
    expect(beginImport(storage, 'q', [entry], sync, false, 'imp-1')).toBe(false)
    expect(localStorage.getItem(STATE_KEY)).toBe(before)
    expect(sync.start).not.toHaveBeenCalled()
    expect(beginImport(localStorage, 'q', [entry], sync, false, 'imp-1')).toBe(true)
    expect(sync.start).toHaveBeenCalledTimes(1)
  })
})
