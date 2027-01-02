// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'

import { characterStrings } from '@/components/site/character-strings'
import {
  CHARACTER_KEY,
  onCharacterChange,
  readCharacters,
} from '@/lib/checklists/progress/character'
import { readRecent } from '@/lib/checklists/progress/character-list'
import { followProgress, onProgressChange } from '@/lib/checklists/progress/follow'
import {
  PROGRESS_KEY,
  emptyProgress,
  forget,
  readProgress,
  writeProgress,
} from '@/lib/checklists/progress/store'
import { GUEST_KEY, readGuest } from '@/lib/progress-sync/guest'
import { QUEUE_KEY, STATE_KEY, readQueue, readState, writeState } from '@/lib/progress-sync/queue'
import { beforeSignOut } from '@/lib/progress-sync/signout'
import { activeSync, resetProgressSync, startProgressSync } from '@/lib/progress-sync/start'
import { switchCharacter } from '@/lib/progress-sync/switch'

// PREM-1. Cambiar de personaje: lo pendiente del que se deja sale a su nombre, se trae todo lo
// del nuevo, el navegador pasa a tener solo lo suyo y desde entonces se sincroniza con él.

vi.mock('@/components/progress-sync/openImport', () => ({ openImport: vi.fn() }))

const profiles = [
  {
    id: 'lin',
    name: 'Lin',
    isDefault: true,
    server: 'Tal Kasha',
    head: '/l.webp',
    readOnly: false,
  },
  { id: 'kiwi', name: 'Kiwi', isDefault: false, server: null, head: null, readOnly: false },
]
const me = { signedIn: true, name: 'Mariana', profiles }

type Call = { url: string; method: string; body?: { profile?: string; entries: unknown[] } }
let calls: Call[]
let pullFails = false
let pushFails = false

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

beforeEach(() => {
  window.localStorage.clear()
  calls = []
  pullFails = false
  pushFails = false
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const call: Call = {
        url,
        method: init?.method ?? 'GET',
        body: init?.body ? (JSON.parse(String(init.body)) as Call['body']) : undefined,
      }
      calls.push(call)
      if (call.method === 'POST') {
        return pushFails ? json({}, 503) : json({ stored: 1, skipped: 0, now: 9_000 })
      }
      if (pullFails && url.includes('profile=kiwi')) return json({}, 503)
      const entries = url.includes('profile=kiwi')
        ? [
            { kind: 'quest', key: '77', at: 300, value: { o: 'done' } },
            { kind: 'soul', key: '62', at: 300 },
          ]
        : []
      return json({ profile: 'x', now: 9_000, entries })
    }),
  )
})
afterEach(() => {
  resetProgressSync()
  vi.unstubAllGlobals()
})

/** Lin atada, con su progreso y una marca que aún no ha salido. */
async function linWithUnsent() {
  const p = emptyProgress()
  p.quests['1'] = { o: 'done', at: 100 }
  p.migrated = { silvestre: 50 }
  window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(p))
  window.localStorage.setItem(STATE_KEY, JSON.stringify({ v: 1, profile: 'lin', capturedAt: 100 }))
  await startProgressSync(me, vi.fn())
  await vi.waitFor(() => expect(calls.length).toBeGreaterThan(0))
  const next = readProgress(window.localStorage)
  next.quests['2'] = { o: 'done', at: 200 }
  writeProgress(window.localStorage, next)
  expect(readQueue(window.localStorage).length).toBe(1)
  calls.length = 0
}

describe('cambiar de personaje', () => {
  it('envía lo pendiente a Lin, trae a Kiwi y el navegador pasa a ser de Kiwi', async () => {
    await linWithUnsent()
    const heard = vi.fn()
    const stopHearing = onCharacterChange(heard)
    const fake = vi.fn()
    window.addEventListener('storage', fake)
    // La checklist repinta las marcas una vez, con todo lo de Kiwi ya escrito.
    const seen: unknown[] = []
    const stop = onProgressChange(() =>
      seen.push([
        Object.keys(readProgress(window.localStorage).quests),
        readState(window.localStorage).profile,
        readCharacters(window.localStorage)?.active,
      ]),
    )

    expect(await switchCharacter('kiwi')).toBe('ok')

    const post = calls.find((call) => call.method === 'POST')!
    expect(post.body).toMatchObject({ profile: 'lin', entries: [{ kind: 'quest', key: '2' }] })
    expect(calls.some((call) => call.url === '/api/progress?profile=kiwi')).toBe(true)
    const now = readProgress(window.localStorage)
    expect(Object.keys(now.quests)).toEqual(['77'])
    expect(now.souls['62']).toBe(300)
    // Las claves antiguas ya importadas en este navegador no se vuelven a ofrecer.
    expect(now.migrated).toEqual({ silvestre: 50 })
    expect(readState(window.localStorage)).toMatchObject({ profile: 'kiwi' })
    expect(readQueue(window.localStorage)).toEqual([])
    expect(readCharacters(window.localStorage)?.active).toBe('kiwi')
    // Los dos quedan entre los últimos usados, para tenerlos arriba en la lista.
    expect(readRecent(window.localStorage)).toEqual(['kiwi', 'lin'])
    // Y su cabecera («Progreso de Kiwi») en esta pestaña, sin imitar el aviso de las demás.
    expect(heard).toHaveBeenCalledOnce()
    expect(fake).not.toHaveBeenCalled()
    expect(seen).toEqual([[['77'], 'kiwi', 'kiwi']])
    stop()
    stopHearing()
    window.removeEventListener('storage', fake)

    // Desde ahora, lo que se marca es de Kiwi.
    calls.length = 0
    const p = readProgress(window.localStorage)
    p.quests['88'] = { o: 'done', at: 400 }
    writeProgress(window.localStorage, p)
    expect(await activeSync()!.flush()).toBe('ok')
    expect(calls.find((call) => call.method === 'POST')!.body).toMatchObject({
      profile: 'kiwi',
      entries: [{ kind: 'quest', key: '88' }],
    })
  })

  it('el personaje al que se importó queda apuntado al cambiar de uno a otro (UX-01)', async () => {
    await linWithUnsent()
    const state = { ...readState(window.localStorage), importTarget: 'lin' }
    window.localStorage.setItem(STATE_KEY, JSON.stringify(state))

    expect(await switchCharacter('kiwi')).toBe('ok')

    expect(readState(window.localStorage)).toMatchObject({ profile: 'kiwi', importTarget: 'lin' })
  })

  it('si lo pendiente no sale (sin red), no cambia nada y lo dice', async () => {
    await linWithUnsent()
    pushFails = true
    const before = window.localStorage.getItem(PROGRESS_KEY)
    expect(await switchCharacter('kiwi')).toBe('unsaved')
    expect(window.localStorage.getItem(PROGRESS_KEY)).toBe(before)
    expect(readState(window.localStorage).profile).toBe('lin')
    expect(readQueue(window.localStorage).length).toBe(1)
    expect(readCharacters(window.localStorage)?.active).toBe('lin')
    expect(calls.some((call) => call.url.includes('profile=kiwi'))).toBe(false)
    // Lin sigue sincronizando.
    expect(activeSync()?.stopped).toBe(false)
  })

  it('si no se puede traer a Kiwi, se queda en Lin con lo suyo', async () => {
    await linWithUnsent()
    pullFails = true
    expect(await switchCharacter('kiwi')).toBe('failed')
    expect(readState(window.localStorage).profile).toBe('lin')
    expect(Object.keys(readProgress(window.localStorage).quests).sort()).toEqual(['1', '2'])
    expect(activeSync()?.stopped).toBe(false)
  })

  it('si el navegador no deja guardar lo de Kiwi (sin espacio), se queda en Lin con lo suyo', async () => {
    await linWithUnsent()
    const storage = window.localStorage
    const setItem = storage.setItem.bind(storage)
    // Lo pendiente de Lin sale; al escribir el progreso de Kiwi el navegador dice que no cabe.
    let full = false
    const spy = vi.spyOn(storage, 'setItem').mockImplementation((key: string, value: string) => {
      if (full && key === PROGRESS_KEY) throw new DOMException('lleno', 'QuotaExceededError')
      setItem(key, value)
    })
    onTestFinished(() => spy.mockRestore())
    const fetch = vi.mocked(
      globalThis.fetch as (url: string, init?: RequestInit) => Promise<Response>,
    )
    const answer = fetch.getMockImplementation()!
    fetch.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.includes('profile=kiwi')) full = true
      return answer(url, init)
    })

    expect(await switchCharacter('kiwi', { storage })).toBe('full')
    expect(readState(storage).profile).toBe('lin')
    expect(readCharacters(storage)?.active).toBe('lin')
    expect(Object.keys(readProgress(storage).quests).sort()).toEqual(['1', '2'])
    expect(activeSync()?.stopped).toBe(false)
  })

  describe('sin espacio para Kiwi, el aviso no promete que la cuenta lo tenga todo', () => {
    /** El navegador no admite el progreso de Kiwi; con `marks`, tampoco una marca nueva de Lin. */
    const noRoom = (marks = false) => {
      const storage = window.localStorage
      const setItem = storage.setItem.bind(storage)
      const spy = vi.spyOn(storage, 'setItem').mockImplementation((key: string, value: string) => {
        if (key === PROGRESS_KEY && (marks || value.includes('"77"'))) {
          throw new DOMException('lleno', 'QuotaExceededError')
        }
        setItem(key, value)
      })
      onTestFinished(() => spy.mockRestore())
      return storage
    }
    const sentKeys = () =>
      calls.flatMap((call) => (call.body?.entries ?? []) as { key: string }[]).map((e) => e.key)

    it('una marca que no se pudo ni guardar no sale, y el cambio dice que no hay sitio', async () => {
      await linWithUnsent()
      const storage = noRoom(true)
      const next = readProgress(storage)
      next.quests['3'] = { o: 'done', at: 250 }
      expect(writeProgress(storage, next)).toBe(false)
      expect(await switchCharacter('kiwi', { storage })).toBe('full')
      expect(sentKeys()).toEqual(['2'])
    })

    it('lo que el servidor no admite tampoco está en la cuenta', async () => {
      await linWithUnsent()
      const storage = noRoom()
      const fetch = vi.mocked(
        globalThis.fetch as (url: string, init?: RequestInit) => Promise<Response>,
      )
      const answer = fetch.getMockImplementation()!
      fetch.mockImplementation(async (url: string, init?: RequestInit) =>
        init?.method === 'POST' ? json({ error: 'profile_read_only' }, 403) : answer(url, init),
      )
      expect(await switchCharacter('kiwi', { storage })).toBe('full')
    })

    it('sin red no se llega a mirar si cabe: lo pendiente no salió', async () => {
      await linWithUnsent()
      const storage = noRoom()
      pushFails = true
      expect(await switchCharacter('kiwi', { storage })).toBe('unsaved')
      expect(readQueue(storage).length).toBe(1)
    })

    it('por eso el texto no habla de la cuenta', () => {
      expect(characterStrings.full).not.toMatch(/cuenta/)
    })
  })

  it('si no puede apuntar que ahora es Kiwi (sin espacio), devuelve lo de Lin', async () => {
    await linWithUnsent()
    const storage = window.localStorage
    const setItem = storage.setItem.bind(storage)
    const spy = vi.spyOn(storage, 'setItem').mockImplementation((key: string, value: string) => {
      if (key === STATE_KEY && value.includes('kiwi')) {
        throw new DOMException('lleno', 'QuotaExceededError')
      }
      setItem(key, value)
    })
    onTestFinished(() => spy.mockRestore())

    // Con lo de Kiwi a nombre de Lin, la siguiente sincronización los mezclaría en la cuenta.
    expect(await switchCharacter('kiwi', { storage })).toBe('full')
    expect(readState(storage).profile).toBe('lin')
    expect(readCharacters(storage)?.active).toBe('lin')
    expect(Object.keys(readProgress(storage).quests).sort()).toEqual(['1', '2'])
    expect(readProgress(storage).souls).toEqual({})
    expect(activeSync()?.stopped).toBe(false)
  })

  it('lo de Lin que no cabe en la cola se le envía igual antes de cambiar', async () => {
    await linWithUnsent()
    const storage = window.localStorage
    const setItem = storage.setItem.bind(storage)
    const spy = vi.spyOn(storage, 'setItem').mockImplementation((key: string, value: string) => {
      if (key === QUEUE_KEY) throw new DOMException('lleno', 'QuotaExceededError')
      setItem(key, value)
    })
    onTestFinished(() => spy.mockRestore())
    const progress = readProgress(storage)
    writeProgress(storage, {
      ...progress,
      quests: { ...progress.quests, 3: { o: 'done', at: 400 } },
    })

    expect(await switchCharacter('kiwi', { storage })).toBe('ok')
    const sent = calls.filter((call) => call.method === 'POST')
    expect(new Set(sent.map((call) => call.body?.profile))).toEqual(new Set(['lin']))
    expect(sent.flatMap((call) => call.body!.entries)).toContainEqual(
      expect.objectContaining({ key: '3', at: 400 }),
    )
    expect(Object.keys(readProgress(storage).quests)).toEqual(['77'])
  })

  it('lo marcado durante el cambio, con el reloj por detrás de lo ya enviado, llega a la cuenta', async () => {
    await linWithUnsent()
    const storage = window.localStorage
    writeState(storage, { ...readState(storage), capturedAt: Date.now() + 86_400_000 })
    const view = followProgress(storage, () => {})
    onTestFinished(() => view.stop())
    const switching = switchCharacter('kiwi', { storage })
    view.update((p, at) => ({ ...p, quests: { ...p.quests, 9: { o: 'done', at } } }))
    expect(await switching).toBe('ok')
    const sent = calls.filter((call) => call.method === 'POST' && call.body?.profile === 'lin')
    expect(sent.flatMap((call) => call.body!.entries)).toContainEqual(
      expect.objectContaining({ key: '9' }),
    )
  })

  describe('con una marca que no cupo en ningún sitio, si el cambio no sale', () => {
    /** Una checklist abierta en un navegador lleno; `mark` devuelve si se guardó. */
    async function fullPage() {
      await linWithUnsent()
      await activeSync()!.flush({ wait: true })
      calls.length = 0
      const full = { off: false }
      const setItem = window.localStorage.setItem.bind(window.localStorage)
      const spy = vi
        .spyOn(window.localStorage, 'setItem')
        .mockImplementation((key: string, value: string) => {
          if (!full.off && (key === PROGRESS_KEY || key === QUEUE_KEY)) {
            throw new DOMException('lleno', 'QuotaExceededError')
          }
          setItem(key, value)
        })
      const view = followProgress(window.localStorage, () => {}, { keepUnsaved: true })
      onTestFinished(() => {
        view.stop()
        spy.mockRestore()
      })
      const mark = (id: string, at: number) =>
        view.update((p) => ({ ...p, quests: { ...p.quests, [id]: { o: 'done', at } } }))
      return { view, mark, full }
    }
    const signOut = () =>
      beforeSignOut({ storage: window.localStorage, sync: activeSync(), fetch: window.fetch })
    const sentTo = (profile: string) =>
      calls
        .filter((call) => call.method === 'POST' && call.body?.profile === profile)
        .flatMap((call) => call.body!.entries.map((entry) => (entry as { key: string }).key))

    it('sin red: sigue pendiente, no deja salir y llega cuando vuelve la red', async () => {
      const { view, mark } = await fullPage()
      expect(mark('3', 400)).toBe(false)
      pushFails = true
      expect(await switchCharacter('kiwi')).toBe('unsaved')
      expect(view.progress.quests['3']).toBeDefined()
      expect(activeSync()?.unsaved.map((entry) => entry.key)).toEqual(['3'])
      expect(await signOut()).toBe(false)
      pushFails = false
      calls.length = 0
      expect(await signOut()).toBe(true)
      expect(sentTo('lin')).toContain('3')
    })

    it.each([
      ['mientras se envía lo de Lin', (call: Call) => call.method === 'POST', 'unsaved'],
      ['mientras se trae a Kiwi', (call: Call) => call.url.includes('profile=kiwi'), 'unsaved'],
    ])('marcada %s: tampoco se olvida', async (_, during, outcome) => {
      const { mark } = await fullPage()
      mark('3', 400)
      const answer = window.fetch
      let marked = false
      vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
        const response = await answer(url, init)
        if (!marked && during(calls.at(-1)!)) {
          marked = true
          expect(mark('4', 500)).toBe(false)
        }
        return response
      })
      expect(await switchCharacter('kiwi')).toBe(outcome)
      expect(readState(window.localStorage).profile).toBe('lin')
      expect(await signOut()).toBe(true)
      expect(sentTo('lin')).toEqual(expect.arrayContaining(['3', '4']))
      expect(sentTo('kiwi')).toEqual([])
    })

    /** Mientras se trae a Kiwi, una vez, `run`. */
    const whilePulling = (run: () => unknown) => {
      const answer = window.fetch
      let ran = false
      vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
        const response = await answer(url, init)
        if (!ran && url.includes('profile=kiwi')) {
          ran = true
          await run()
        }
        return response
      })
    }

    it('otra pestaña cambia a Kiwi mientras tanto: lo marcado ya con Kiwi va a Kiwi', async () => {
      const { view, mark, full } = await fullPage()
      whilePulling(() => {
        full.off = true
        const kiwi = { ...emptyProgress(), quests: { 77: { o: 'done' as const, at: 300 } } }
        window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(kiwi))
        window.localStorage.setItem(
          STATE_KEY,
          JSON.stringify({ v: 1, profile: 'kiwi', capturedAt: 300 }),
        )
        full.off = false
        view.refresh()
        expect(mark('9', 500)).toBe(false)
      })
      await switchCharacter('kiwi')
      expect(await signOut()).toBe(true)
      expect(sentTo('kiwi')).toContain('9')
      expect(sentTo('lin')).not.toContain('9')
    })

    it.each([
      ['un cambio', false],
      ['otro intento, que no hace nada', true],
    ])('cerrar sesión espera a que acabe el cambio en marcha: %s', async (_, twice) => {
      const { mark } = await fullPage()
      let ready: Promise<unknown> | undefined
      whilePulling(() => {
        mark('4', 500)
        if (twice) void switchCharacter('kiwi')
        ready = beforeSignOut({ storage: window.localStorage, fetch: window.fetch })
        // Kiwi tarda en llegar: a cerrar sesión le daría tiempo a acabar antes.
        return Promise.race([ready, new Promise((resolve) => setTimeout(resolve, 100))])
      })
      await switchCharacter('kiwi')
      expect(await ready).toBe(true)
      expect(sentTo('lin')).toContain('4')
    })
  })

  it('lo de Lin que no cupo no se envía a nombre de Kiwi si otra ventana ya cambió', async () => {
    await linWithUnsent()
    let full = true
    const setItem = window.localStorage.setItem.bind(window.localStorage)
    const spy = vi
      .spyOn(window.localStorage, 'setItem')
      .mockImplementation((key: string, value: string) => {
        if (full && key === QUEUE_KEY) throw new DOMException('lleno', 'QuotaExceededError')
        setItem(key, value)
      })
    onTestFinished(() => spy.mockRestore())
    const now = readProgress(window.localStorage)
    now.quests['3'] = { o: 'done', at: 400 }
    writeProgress(window.localStorage, now)
    expect(activeSync()?.unsaved.map((entry) => entry.key)).toEqual(['3'])
    // La otra ventana dejó el navegador en Kiwi, con lo suyo; esta aún no hizo nada desde entonces.
    full = false
    const kiwi = emptyProgress()
    kiwi.quests['77'] = { o: 'done', at: 300 }
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(kiwi))
    window.localStorage.setItem(
      STATE_KEY,
      JSON.stringify({ v: 1, profile: 'kiwi', capturedAt: 300 }),
    )
    window.localStorage.removeItem(QUEUE_KEY)

    expect(await switchCharacter('lin')).toBe('ok')
    expect(calls.filter((call) => call.method === 'POST')).toEqual([])
  })

  it('una marca hecha mientras se trae a Kiwi no se pierde: se queda en Lin', async () => {
    await linWithUnsent()
    const fetch = vi.mocked(
      globalThis.fetch as (url: string, init?: RequestInit) => Promise<Response>,
    )
    const answer = fetch.getMockImplementation()!
    fetch.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.includes('profile=kiwi')) {
        const now = readProgress(window.localStorage)
        now.quests['3'] = { o: 'done', at: 400 }
        writeProgress(window.localStorage, now)
      }
      return answer(url, init)
    })

    expect(await switchCharacter('kiwi')).toBe('unsaved')
    expect(readState(window.localStorage).profile).toBe('lin')
    expect(Object.keys(readProgress(window.localStorage).quests).sort()).toEqual(['1', '2', '3'])
    expect(activeSync()?.stopped).toBe(false)
  })

  it('el mismo personaje no hace nada; uno que no es de la cuenta, tampoco', async () => {
    await linWithUnsent()
    expect(await switchCharacter('lin')).toBe('same')
    expect(await switchCharacter('ajeno')).toBe('failed')
    expect(readState(window.localStorage).profile).toBe('lin')
    expect(calls.some((call) => call.method === 'GET')).toBe(false)
  })

  it('con el diálogo de importar abierto no se cambia', async () => {
    window.localStorage.setItem(STATE_KEY, JSON.stringify({ v: 1, pending: true }))
    window.localStorage.setItem(
      CHARACTER_KEY,
      JSON.stringify({ v: 1, active: 'lin', list: profiles }),
    )
    expect(await switchCharacter('kiwi')).toBe('busy')
    expect(window.localStorage.getItem(QUEUE_KEY)).toBeNull()
    expect(calls).toEqual([])
  })
})

describe('con progreso que se dejó fuera de la cuenta (leftOut)', () => {
  /** Lin, con lo suyo en la cuenta (1 y 2) y dos marcas que no se importaron (50 y 51). */
  async function linLeftOut() {
    await linWithUnsent()
    const storage = window.localStorage
    const p = readProgress(storage)
    p.quests['50'] = { o: 'done', at: 40 }
    p.quests['51'] = { o: 3, by: { c: 7, s: 'a' }, at: 41 }
    storage.setItem(PROGRESS_KEY, JSON.stringify(p))
    writeState(storage, { ...readState(storage), leftOut: true })
    const fetch = vi.mocked(
      globalThis.fetch as (url: string, init?: RequestInit) => Promise<Response>,
    )
    const answer = fetch.getMockImplementation()!
    fetch.mockImplementation(async (url: string, init?: RequestInit) =>
      init?.method !== 'POST' && url.includes('profile=lin')
        ? json({
            now: 9_000,
            entries: [
              { kind: 'quest', key: '1', at: 100, value: { o: 'done' } },
              { kind: 'quest', key: '2', at: 200, value: { o: 'done' } },
            ],
          })
        : answer(url, init),
    )
    return storage
  }

  it('cambia, lo aparta sin enviarlo y vuelve al cerrar sesión', async () => {
    const storage = await linLeftOut()
    expect(await switchCharacter('kiwi')).toBe('ok')
    expect(Object.keys(readProgress(storage).quests)).toEqual(['77'])
    expect(readState(storage)).toMatchObject({ profile: 'kiwi' })
    expect(readState(storage).leftOut).toBeUndefined()
    // Solo lo que no está en la cuenta: lo de Lin no se queda en el navegador.
    expect(readGuest(storage)?.quests).toEqual({
      '50': { o: 'done', at: 40 },
      '51': { o: 3, by: { c: 7, s: 'a' }, at: 41 },
    })
    const sent = calls.flatMap((call) => call.body?.entries ?? []) as { key: string }[]
    expect(sent.map(({ key }) => key)).toEqual(['2'])

    expect(await beforeSignOut()).toBe(true)
    expect(Object.keys(readProgress(storage).quests)).toEqual(['50', '51'])
    expect(readProgress(storage).migrated).toEqual({ silvestre: 50 })
  })

  it('se junta con lo que ya estaba apartado', async () => {
    const storage = await linLeftOut()
    const old = emptyProgress()
    old.quests['60'] = { o: 'done', at: 5 }
    storage.setItem(GUEST_KEY, JSON.stringify(old))
    expect(await switchCharacter('kiwi')).toBe('ok')
    expect(Object.keys(readGuest(storage)!.quests)).toEqual(['50', '51', '60'])
  })

  it('lo de la cuenta que ya se juntó en este navegador no se aparta', async () => {
    const storage = await linLeftOut()
    const fetch = vi.mocked(
      globalThis.fetch as (url: string, init?: RequestInit) => Promise<Response>,
    )
    const answer = fetch.getMockImplementation()!
    // La cuenta guarda la 70 aparte, de una checklist; aquí ya es de todas (join.ts).
    fetch.mockImplementation(async (url: string, init?: RequestInit) => {
      const response = await answer(url, init)
      if (init?.method === 'POST' || !url.includes('profile=lin')) return response
      const body = (await response.json()) as { now: number; entries: unknown[] }
      const apart = { kind: 'quest', key: '7:70', at: 60, value: { o: 'done', by: { c: 7 } } }
      return json({ ...body, entries: [...body.entries, apart] })
    })
    const p = readProgress(storage)
    p.quests['70'] = { o: 'done', by: { c: 7 }, at: 60 }
    forget(p, 'quests', ['7:70'], 61)
    storage.setItem(PROGRESS_KEY, JSON.stringify(p))
    expect(await switchCharacter('kiwi')).toBe('ok')
    const guest = readGuest(storage)!
    expect(Object.keys(guest.quests)).toEqual(['50', '51'])
    expect(guest.gone).toBeUndefined()
  })

  it('lo que la cuenta tiene igual con otra hora no se aparta', async () => {
    const storage = await linLeftOut()
    const p = readProgress(storage)
    delete p.quests['50']
    delete p.quests['51']
    // El servidor recortó la hora de un reloj adelantado: allí es la de las 200.
    p.quests['2'] = { o: 'done', at: 250 }
    storage.setItem(PROGRESS_KEY, JSON.stringify(p))
    expect(await switchCharacter('kiwi')).toBe('ok')
    expect(readGuest(storage)).toBeNull()
  })

  it.each(['profile=lin', 'profile=kiwi'])('si falla %s, no cambia ni aparta nada', async (url) => {
    const storage = await linLeftOut()
    const fetch = vi.mocked(
      globalThis.fetch as (url: string, init?: RequestInit) => Promise<Response>,
    )
    const answer = fetch.getMockImplementation()!
    fetch.mockImplementation(async (to: string, init?: RequestInit) =>
      init?.method !== 'POST' && to.includes(url) ? json({}, 503) : answer(to, init),
    )
    const before = storage.getItem(PROGRESS_KEY)
    expect(await switchCharacter('kiwi')).toBe('failed')
    expect(storage.getItem(PROGRESS_KEY)).toBe(before)
    expect(readState(storage)).toMatchObject({ profile: 'lin', leftOut: true })
    expect(readGuest(storage)).toBeNull()
  })

  it.each([GUEST_KEY, PROGRESS_KEY])('si no cabe %s, se queda en Lin con todo', async (name) => {
    const storage = await linLeftOut()
    const setItem = storage.setItem.bind(storage)
    const before = storage.getItem(PROGRESS_KEY)
    const spy = vi.spyOn(storage, 'setItem').mockImplementation((key: string, value: string) => {
      if (key === name) throw new DOMException('lleno', 'QuotaExceededError')
      setItem(key, value)
    })
    onTestFinished(() => spy.mockRestore())
    expect(await switchCharacter('kiwi')).toBe('full')
    expect(storage.getItem(PROGRESS_KEY)).toBe(before)
    expect(readState(storage)).toMatchObject({ profile: 'lin', leftOut: true })
    expect(storage.getItem(GUEST_KEY)).toBeNull()
  })
  it('si no puede apuntar a Kiwi ni devolver lo de Lin, lo apartado no se pierde', async () => {
    const storage = await linLeftOut()
    const setItem = storage.setItem.bind(storage)
    let full = false
    const spy = vi.spyOn(storage, 'setItem').mockImplementation((key: string, value: string) => {
      full ||= key === STATE_KEY && value.includes('kiwi')
      if (full && (key === STATE_KEY || key === PROGRESS_KEY)) {
        throw new DOMException('lleno', 'QuotaExceededError')
      }
      setItem(key, value)
    })
    onTestFinished(() => spy.mockRestore())
    expect(await switchCharacter('kiwi')).toBe('full')
    const kept = { ...readGuest(storage)?.quests, ...readProgress(storage).quests }
    expect(Object.keys(kept)).toEqual(expect.arrayContaining(['50', '51']))
  })
})
