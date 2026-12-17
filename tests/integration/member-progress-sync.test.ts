import { randomUUID } from 'node:crypto'

import { eq, inArray } from '@payloadcms/db-postgres/drizzle'
import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { PROGRESS_KEY, parseProgress, writeProgress } from '@/lib/checklists/progress/store'
import { createMemberAuth } from '@/lib/members/auth'
import { handleProgressGet, handleProgressPost } from '@/lib/members/progress-http'
import { member, memberEntitlement, memberRateLimit } from '@/lib/members/schema'
import { beginImport, findLocal, finishImport } from '@/lib/progress-sync/import'
import { readQueue, type SyncStorage } from '@/lib/progress-sync/queue'
import { createSync } from '@/lib/progress-sync/sync'

import { startPayload } from './payload'

// PROG-5. El sincronizador del navegador contra los manejadores de /api/progress de verdad y un
// Postgres de verdad: dos «navegadores» (dos almacenes) de la misma cuenta.
const SECRET = 'secreto-de-pruebas-de-integracion-de-miembros-0123456789'
const ORIGIN = 'http://localhost:3000'
const STEP = randomUUID()

let payload: Payload
let auth: ReturnType<typeof newAuth>
const created: string[] = []

function newAuth() {
  return createMemberAuth(payload.db.drizzle, {
    env: { BETTER_AUTH_SECRET: SECRET, BETTER_AUTH_URL: ORIGIN },
    plugins: [testUtils()],
  })
}

async function newMember() {
  const { test } = await auth.$context
  const id = randomUUID()
  const saved = await test.saveUser(
    test.createUser({ id, email: `sync-${id}@torrentearcano.test`, name: 'Aventurera' }),
  )
  created.push(saved.id)
  return { id: saved.id, headers: await test.getAuthHeaders({ userId: saved.id }) }
}

function browser(): SyncStorage & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  }
}

/** El `fetch` de un navegador con esa sesión, atendido por los manejadores reales. */
function fetcher(headers: Headers | undefined) {
  const deps = {
    auth,
    db: payload.db.drizzle,
    env: { BETTER_AUTH_SECRET: SECRET, BETTER_AUTH_URL: ORIGIN },
  }
  return (input: string, init?: RequestInit) => {
    const h = new Headers(headers)
    new Headers(init?.headers).forEach((value, name) => h.set(name, value))
    const post = init?.method === 'POST'
    if (post) h.set('origin', ORIGIN)
    const request = new Request(`${ORIGIN}${input}`, { ...init, headers: h })
    return post ? handleProgressPost(request, deps) : handleProgressGet(request, deps)
  }
}

const tick = (storage: SyncStorage, key: string, at: number) => {
  const progress = parseProgress(storage.getItem(PROGRESS_KEY))
  progress.quests[key] = { o: 'done', at }
  writeProgress(storage, progress)
}
const untick = (storage: SyncStorage, key: string, at: number) => {
  const progress = parseProgress(storage.getItem(PROGRESS_KEY))
  delete progress.quests[key]
  progress.gone = { quests: { [key]: at }, steps: {}, prereqs: {}, owned: {}, souls: {} }
  writeProgress(storage, progress)
}
const quests = (storage: SyncStorage) =>
  Object.keys(parseProgress(storage.getItem(PROGRESS_KEY)).quests)

const previousFlag = process.env.MEMBERS_ENABLED

beforeAll(async () => {
  payload = await startPayload()
  auth = newAuth()
})
beforeEach(() => {
  process.env.MEMBERS_ENABLED = '1'
})
afterEach(() => {
  if (previousFlag === undefined) delete process.env.MEMBERS_ENABLED
  else process.env.MEMBERS_ENABLED = previousFlag
})
afterAll(async () => {
  if (created.length === 0) return
  await payload.db.drizzle.delete(member).where(inArray(member.id, created))
  for (const id of created) {
    await payload.db.drizzle
      .delete(memberRateLimit)
      .where(eq(memberRateLimit.key, `progress:${id}`))
  }
})

describe('sincronización contra /api/progress', () => {
  it('lo que marca un navegador llega a otro de la misma cuenta, y lo desmarcado también', async () => {
    const { headers } = await newMember()
    const [a, b] = [browser(), browser()]
    const syncA = createSync({ storage: a, fetch: fetcher(headers), locks: null })
    const syncB = createSync({ storage: b, fetch: fetcher(headers), locks: null })
    syncA.start()
    syncB.start()

    tick(a, '1203', Date.now() - 2000)
    tick(a, '1204', Date.now() - 1000)
    expect(await syncA.flush()).toBe('ok')
    expect(readQueue(a)).toEqual([])

    expect(await syncB.pull()).toBe('ok')
    expect(quests(b).sort()).toEqual(['1203', '1204'])

    untick(b, '1203', Date.now())
    expect(await syncB.flush()).toBe('ok')
    expect(await syncA.pull()).toBe('ok')
    expect(quests(a)).toEqual(['1204'])
    syncA.stop()
    syncB.stop()
  })

  it('el servidor admite todas las claves que escribe el cliente', async () => {
    const { headers } = await newMember()
    const store = browser()
    const sync = createSync({ storage: store, fetch: fetcher(headers), locks: null })
    sync.start()
    const progress = parseProgress(null)
    const at = Date.now() - 500
    progress.quests['1203'] = { o: 'done', by: { c: 5, s: STEP }, at }
    progress.steps[STEP] = { done: true, at, auto: true }
    progress.prereqs['5:armadura'] = at
    progress.owned[`17994@orden #2#${STEP}`] = at
    progress.souls['62'] = at
    writeProgress(store, progress)
    expect(readQueue(store)).toHaveLength(5)
    expect(await sync.flush()).toBe('ok')
    expect(readQueue(store)).toEqual([])
    sync.stop()
  })

  it('sin sesión (401) la sincronización se para y la cola se queda', async () => {
    const store = browser()
    const sync = createSync({ storage: store, fetch: fetcher(undefined), locks: null })
    sync.start()
    tick(store, '1203', Date.now() - 1000)
    expect(await sync.flush()).toBe('stopped')
    expect(sync.stopped).toBe(true)
    expect(readQueue(store)).toHaveLength(1)
    sync.stop()
  })

  it('el contador de almas va de un navegador a otro con Premium y sube como marcada sin él', async () => {
    const { id, headers } = await newMember()
    const at = Date.now() - 1000
    const [a, b] = [browser(), browser()]
    const progress = parseProgress(null)
    progress.souls['62'] = at
    progress.soulCounts = { '62': 5 }
    writeProgress(a, progress)
    const syncA = createSync({ storage: a, fetch: fetcher(headers), locks: null })
    syncA.start()
    expect(await syncA.flush()).toBe('ok')
    const syncB = createSync({ storage: b, fetch: fetcher(headers), locks: null })
    expect(await syncB.pull()).toBe('ok')
    // Sin Premium el servidor lo guardó marcada: el otro navegador la ve una vez.
    expect(parseProgress(b.getItem(PROGRESS_KEY)).souls['62']).toBe(at)
    expect(parseProgress(b.getItem(PROGRESS_KEY)).soulCounts).toBeUndefined()

    await payload.db.drizzle
      .insert(memberEntitlement)
      .values({ memberId: id, source: 'manual', plan: 'beta', status: 'active' })
    progress.souls['62'] = at + 10
    writeProgress(a, progress)
    expect(await syncA.flush()).toBe('ok')
    expect(await syncB.pull()).toBe('ok')
    expect(parseProgress(b.getItem(PROGRESS_KEY)).soulCounts).toEqual({ '62': 5 })
    syncA.stop()
    syncB.stop()
  })

  it('la importación sube lo elegido, el servidor lo confirma y otro navegador lo trae', async () => {
    const { headers } = await newMember()
    const [a, b] = [browser(), browser()]
    const at = Date.now() - 1000
    const progress = parseProgress(null)
    progress.quests['1203'] = { o: 'done', at }
    progress.souls['62'] = at
    a.setItem(PROGRESS_KEY, JSON.stringify(progress))

    const found = await findLocal(a, { keys: [] })
    expect(found.found).toBe(true)
    const syncA = createSync({ storage: a, fetch: fetcher(headers), locks: null })
    beginImport(a, undefined, found.entries, syncA)
    expect(await finishImport(a, syncA, [])).toBe('ok')
    expect(readQueue(a)).toEqual([])

    const syncB = createSync({ storage: b, fetch: fetcher(headers), locks: null })
    expect(await syncB.pull()).toBe('ok')
    expect(quests(b)).toEqual(['1203'])
    expect(parseProgress(b.getItem(PROGRESS_KEY)).souls['62']).toBe(at)
    syncA.stop()
    syncB.stop()
  })
})
