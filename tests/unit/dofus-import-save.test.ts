import { describe, expect, it, vi } from 'vitest'

import { saveQuests } from '@/lib/dofus-import/client/save'
import type { SyncEntry } from '@/lib/progress-sync/entries'

// Guardar lo leído: las misiones van al personaje elegido, en una importación que se puede
// deshacer, y sin reescribir las que ya tenía hechas.

const PROFILE = '11111111-1111-4111-8111-111111111111'
const NOW = 1_800_000_000_000

type Answer = { status?: number; body?: unknown }
function server(answers: Record<string, Answer | ((body: unknown) => Answer)>) {
  const calls: { route: string; body?: unknown }[] = []
  const fetcher = vi.fn(async (input: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    const body = init?.body ? JSON.parse(String(init.body)) : undefined
    calls.push({ route: `${method} ${input}`, ...(body && { body }) })
    const answer = answers[`${method} ${input.split('?')[0]}`]!
    const { status = 200, body: out = {} } = typeof answer === 'function' ? answer(body) : answer
    return Response.json(out, { status })
  })
  return { calls, fetcher }
}
const progress = (entries: object[] = []) => ({ body: { now: NOW, entries } })
const started = { status: 201, body: { id: 'lote', profile: PROFILE } }

describe('saveQuests', () => {
  it('sube las que faltan al personaje elegido, en una importación, con la hora del servidor', async () => {
    const { calls, fetcher } = server({
      'GET /api/progress': progress([
        { kind: 'quest', key: '10', at: 5, value: { o: 'done' } },
        { kind: 'quest', key: '11', at: 5, removed: true },
        { kind: 'quest', key: '12', at: 5, value: { o: 'stop' } },
        { kind: 'step', key: '13', at: 5, value: { done: true } },
      ]),
      'POST /api/progress/imports': started,
      'POST /api/progress': { body: { now: NOW } },
    })
    expect(await saveQuests([10, 11, 12, 13], { fetcher, profile: PROFILE })).toEqual({
      status: 'ok',
      added: 3,
      already: 1,
      changed: true,
    })
    expect(calls).toEqual([
      { route: `GET /api/progress?profile=${PROFILE}` },
      { route: 'POST /api/progress/imports', body: { profile: PROFILE } },
      {
        route: 'POST /api/progress',
        body: {
          profile: PROFILE,
          import: 'lote',
          entries: ['11', '12', '13'].map((key) => ({
            kind: 'quest',
            key,
            at: NOW,
            value: { o: 'done' },
          })),
        },
      },
    ])
  })

  it('si ya las tenía todas no crea una importación vacía', async () => {
    const { calls, fetcher } = server({
      'GET /api/progress': progress([{ kind: 'quest', key: '10', at: 5, value: { o: 'done' } }]),
    })
    expect(await saveQuests([10], { fetcher, profile: PROFILE })).toEqual({
      status: 'ok',
      added: 0,
      already: 1,
      changed: false,
    })
    expect(calls).toHaveLength(1)
  })

  it('el reintento sigue en la importación que quedó a medias', async () => {
    let fail = true
    const had: SyncEntry = { kind: 'quest', key: '9', at: 5, value: { o: 'done' } }
    const { calls, fetcher } = server({
      // Al reintentar, la 10 ya subió: no cuenta como una que ya tenía.
      'GET /api/progress': () => progress(fail ? [had] : [had, { ...had, key: '10' }]),
      'POST /api/progress/imports': started,
      'POST /api/progress': () => (fail ? { status: 404 } : { body: { now: NOW } }),
    })
    const first = await saveQuests([9, 10, 11], { fetcher, profile: PROFILE })
    const unfinished = {
      importId: 'lote',
      profile: PROFILE,
      before: new Map([['9', had]]),
      sent: new Map([
        ['10', NOW],
        ['11', NOW],
      ]),
    }
    expect(first).toEqual({ status: 'failed', unfinished })
    fail = false
    const second = await saveQuests([9, 10, 11], { fetcher, profile: PROFILE, unfinished })
    expect(second).toEqual({ status: 'ok', added: 2, already: 1, changed: true })
    expect(calls.filter(({ route }) => route.endsWith('/imports'))).toHaveLength(1)

    // Entre un intento y otro se puede cambiar la lista: se cuenta la que se guarda.
    const fewer = await saveQuests([10, 11, 12], { fetcher, profile: PROFILE, unfinished })
    expect(fewer).toEqual({ status: 'ok', added: 3, already: 0, changed: true })

    // En otro personaje empieza otra.
    const other = '22222222-2222-4222-8222-222222222222'
    await saveQuests([11], { fetcher, profile: other, unfinished })
    expect(calls.filter(({ route }) => route.endsWith('/imports'))).toHaveLength(2)
  })

  it('al reintentar, lo que ya subió y se desmarcó vuelve a como estaba', async () => {
    const LATER = NOW + 60_000
    const done = (key: string, at: number) => ({ kind: 'quest', key, at, value: { o: 'done' } })
    const stopped: SyncEntry = { kind: 'quest', key: '11', at: 5, value: { o: 'stop' } }
    const { calls, fetcher } = server({
      // La 13 no llegó a subir; la 12 la volvió a marcar otro navegador.
      'GET /api/progress': {
        body: {
          now: LATER,
          entries: [done('10', NOW), done('11', NOW), done('12', NOW + 5), done('14', NOW)],
        },
      },
      'POST /api/progress': { body: { now: LATER } },
    })
    const unfinished = {
      importId: 'lote',
      profile: PROFILE,
      before: new Map([['11', stopped]]),
      sent: new Map(['10', '11', '12', '13', '14'].map((key) => [key, NOW])),
    }
    expect(await saveQuests([14], { fetcher, profile: PROFILE, unfinished })).toEqual({
      status: 'ok',
      added: 1,
      already: 0,
      changed: true,
    })
    expect(calls.at(-1)?.body).toEqual({
      profile: PROFILE,
      import: 'lote',
      entries: [
        { kind: 'quest', key: '10', at: LATER, removed: true },
        { kind: 'quest', key: '11', at: LATER, value: { o: 'stop' } },
      ],
    })
  })

  it('si la sesión caduca al reintentar, la importación a medias sigue abierta', async () => {
    const { fetcher } = server({ 'GET /api/progress': { status: 401 } })
    const unfinished = {
      importId: 'lote',
      profile: PROFILE,
      before: new Map(),
      sent: new Map([['10', NOW]]),
    }
    expect(await saveQuests([10], { fetcher, profile: PROFILE, unfinished })).toEqual({
      status: 'session',
      unfinished,
    })
  })

  it('un reintento que solo quita también cambia el personaje', async () => {
    const done = (key: string, at: number) => ({ kind: 'quest', key, at, value: { o: 'done' } })
    const { fetcher } = server({
      'GET /api/progress': progress([done('9', 5), done('10', NOW - 5)]),
      'POST /api/progress': { body: { now: NOW } },
    })
    const had: SyncEntry = { kind: 'quest', key: '9', at: 5, value: { o: 'done' } }
    const unfinished = {
      importId: 'lote',
      profile: PROFILE,
      before: new Map([['9', had]]),
      sent: new Map([['10', NOW - 5]]),
    }
    expect(await saveQuests([9], { fetcher, profile: PROFILE, unfinished })).toEqual({
      status: 'ok',
      added: 0,
      already: 1,
      changed: true,
    })
  })

  it('dice por qué no pudo: sesión, solo lectura, lleno', async () => {
    const run = (answers: Parameters<typeof server>[0]) =>
      saveQuests([10], { fetcher: server(answers).fetcher, profile: PROFILE })
    expect(await run({ 'GET /api/progress': { status: 401 } })).toEqual({ status: 'session' })
    expect(await run({ 'GET /api/progress': { status: 404 } })).toEqual({ status: 'failed' })
    const readOnly = { status: 403, body: { error: 'profile_read_only' } }
    expect(
      await run({ 'GET /api/progress': progress(), 'POST /api/progress/imports': readOnly }),
    ).toEqual({ status: 'read-only' })
    expect(
      await run({
        'GET /api/progress': progress(),
        'POST /api/progress/imports': started,
        'POST /api/progress': { status: 413, body: { error: 'profile_full' } },
      }),
    ).toMatchObject({ status: 'full', unfinished: { importId: 'lote' } })
  })
})
