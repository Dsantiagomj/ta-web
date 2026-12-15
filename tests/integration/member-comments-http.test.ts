import { randomUUID } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres'
import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import {
  handleCommentDelete,
  handleCommentPatch,
  handleCommentReport,
  handleCommentsGet,
  handleCommentsPost,
  type CommentsDeps,
} from '@/lib/comments/http'
import { EDIT_LIMIT, EDIT_WINDOW_MS } from '@/lib/comments/rules'
import { blockMember } from '@/lib/comments/store'
import { createMemberAuth } from '@/lib/members/auth'
import { RATE_LIMIT_MAX, takeRateLimit } from '@/lib/members/progress'

import { startPayload } from './payload'

// D-16 (S20) por HTTP: sesiones reales (plugin de pruebas de Better Auth) y la base migrada.
// La guía publicada se finge (`guidePublished`): las guías son de Payload, no de esta prueba.
const SECRET = 'secreto-de-pruebas-de-integracion-de-miembros-0123456789'
const ORIGIN = 'http://localhost:3000'
const ENV = { BETTER_AUTH_SECRET: SECRET, BETTER_AUTH_URL: ORIGIN, MEMBERS_ENABLED: '1' }
const NOW = 1_800_000_000_000
const PUBLISHED = 4242

let payload: Payload
let auth: ReturnType<typeof newAuth>

function newAuth() {
  return createMemberAuth(payload.db.drizzle, { env: ENV, plugins: [testUtils()] })
}
let clock = NOW
const created: string[] = []
let nextGuide = 800_000 + Math.floor(Math.random() * 90_000)

const deps = (env: Record<string, string> = ENV): CommentsDeps => ({
  auth,
  db: payload.db.drizzle,
  now: () => clock,
  env,
  guidePublished: async (id) => id === PUBLISHED || id >= 800_000,
})

async function newMember() {
  const { test } = await auth.$context
  const id = randomUUID()
  const saved = await test.saveUser(
    // Con 30 días de cuenta al reloj de la prueba: sus reportes cuentan para el auto-ocultado.
    test.createUser({
      id,
      email: `cmt-${id}@torrentearcano.test`,
      name: 'Aventurera',
      createdAt: new Date(NOW - 30 * 24 * 60 * 60_000),
    }),
  )
  created.push(saved.id)
  return { id: saved.id, headers: await test.getAuthHeaders({ userId: saved.id }) }
}

function request(
  method: string,
  path: string,
  headers?: Headers,
  body?: unknown,
  extra: Record<string, string | null> = {},
) {
  const h = new Headers(headers)
  if (body !== undefined) h.set('content-type', 'application/json')
  h.set('origin', ORIGIN)
  for (const [name, value] of Object.entries(extra)) {
    if (value === null) h.delete(name)
    else h.set(name, value)
  }
  return new Request(`${ORIGIN}${path}`, {
    method,
    headers: h,
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  })
}

const list = (guide: number | string, headers?: Headers, env?: Record<string, string>) =>
  handleCommentsGet(request('GET', `/api/comentarios?guide=${guide}`, headers), deps(env))
const post = (headers: Headers | undefined, body: unknown, extra = {}) =>
  handleCommentsPost(request('POST', '/api/comentarios', headers, body, extra), deps())
const patch = (headers: Headers, id: string, body: unknown) =>
  handleCommentPatch(request('PATCH', `/api/comentarios/${id}`, headers, body), id, deps())
const remove = (headers: Headers, id: string) =>
  handleCommentDelete(request('DELETE', `/api/comentarios/${id}`, headers), id, deps())
const report = (headers: Headers, id: string, reason: unknown) =>
  handleCommentReport(
    request('POST', `/api/comentarios/${id}/reporte`, headers, { reason }),
    id,
    deps(),
  )

async function publish(headers: Headers, guideId: number, body = 'Un truco') {
  const response = await post(headers, { guideId, body })
  expect(response.status).toBe(201)
  return ((await response.json()) as { comment: { id: string } }).comment.id
}

beforeAll(async () => {
  payload = await startPayload()
  auth = newAuth()
})

afterAll(async () => {
  for (const id of created)
    await payload.db.drizzle.execute(sql`DELETE FROM member WHERE id = ${id}`)
  await payload.destroy()
})

describe('GET /api/comentarios', () => {
  it('sin sesión lee y no puede escribir; nada se guarda en caché', async () => {
    const response = await list(nextGuide++)

    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(await response.json()).toEqual({ comments: [], next: null, viewer: { signedIn: false } })
  })

  it('con sesión dice con qué nombre firma y si puede escribir', async () => {
    const me = await newMember()

    const body = await (await list(nextGuide++, me.headers)).json()

    expect(body.viewer).toEqual({
      signedIn: true,
      canWrite: true,
      author: { name: 'Aventurera', head: null },
    })
  })

  it('en la beta solo lee quien tiene sesión: sin ella, 404 como si no existiera', async () => {
    const beta = { ...ENV, MEMBERS_BETA: '1' }
    expect((await list(nextGuide, undefined, beta)).status).toBe(404)
    const me = await newMember()
    const response = await list(nextGuide++, me.headers, beta)
    expect(response.status).toBe(200)
    expect((await response.json()).viewer.signedIn).toBe(true)
  })

  it('404 con las cuentas apagadas; 400 sin una guía válida', async () => {
    expect((await list(1, undefined, { ...ENV, MEMBERS_ENABLED: '' })).status).toBe(404)
    const bad = await list('abc')
    expect(bad.status).toBe(400)
    expect(await bad.json()).toEqual({ error: 'invalid_guide' })
  })
  it('un cursor o una guía hostiles nunca dan 500 (verificación de CMT-2)', async () => {
    const uuid = '00000000-0000-0000-0000-000000000000'
    for (const query of [
      `guide=${PUBLISHED}&before=999999999999999_${uuid}`,
      `guide=${PUBLISHED}&before=0_${uuid}`,
      `guide=${PUBLISHED}&before=1'%3B--_${uuid}`,
      `guide=${PUBLISHED}&before=${'9'.repeat(400)}`,
      `guide=99999999999`,
      `guide=-1`,
    ]) {
      const response = await handleCommentsGet(request('GET', `/api/comentarios?${query}`), deps())
      expect([query, [200, 400].includes(response.status)]).toEqual([query, true])
      expect(response.headers.get('cache-control')).toBe('private, no-store')
    }
  })
})

describe('POST /api/comentarios', () => {
  it('publica al momento y la guía lo muestra como suyo', async () => {
    const me = await newMember()
    const guide = nextGuide++

    const response = await post(me.headers, { guideId: guide, body: '  Llevad pan.  ' })

    expect(response.status).toBe(201)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    const { comment } = await response.json()
    expect(comment).toMatchObject({ body: 'Llevad pan.', mine: true, editable: true })
    const page = await (await list(guide, me.headers)).json()
    expect(page.comments.map((c: { id: string }) => c.id)).toEqual([comment.id])
  })

  it('pide Origin del sitio (403) y sesión (401)', async () => {
    const me = await newMember()
    expect(
      (await post(me.headers, { guideId: PUBLISHED, body: 'x' }, { origin: null })).status,
    ).toBe(403)
    expect(
      (await post(me.headers, { guideId: PUBLISHED, body: 'x' }, { origin: 'https://evil.test' }))
        .status,
    ).toBe(403)
    expect((await post(undefined, { guideId: PUBLISHED, body: 'x' })).status).toBe(401)
  })

  it('valida tipo, tamaño y campos del cuerpo', async () => {
    const me = await newMember()
    const send = async (body: unknown, extra = {}) => {
      const response = await post(me.headers, body, extra)
      return [response.status, response.status === 415 ? null : await response.json()]
    }

    expect(await send({ guideId: PUBLISHED, body: 'x' }, { 'content-type': 'text/plain' })).toEqual(
      [415, null],
    )
    expect(await send('{')).toEqual([400, { error: 'invalid_json' }])
    expect(await send({ guideId: PUBLISHED, body: 'x', extra: 1 })).toEqual([
      400,
      { error: 'invalid_body' },
    ])
    expect(await send({ guideId: PUBLISHED, body: '   ' })).toEqual([
      400,
      { error: 'invalid_body' },
    ])
    expect(await send({ guideId: PUBLISHED, body: 'a'.repeat(1001) })).toEqual([
      400,
      { error: 'invalid_body' },
    ])
    expect(await send({ guideId: 'x', body: 'hola' })).toEqual([400, { error: 'invalid_guide' }])
    expect(await send({ guideId: 7, body: 'hola' })).toEqual([404, { error: 'unknown_guide' }])
    expect(await send({ guideId: PUBLISHED, body: 'a'.repeat(9_000) })).toEqual([
      413,
      { error: 'too_large' },
    ])
  })

  it('como mucho 5 por hora (S20.5): el sexto da 429 con Retry-After', async () => {
    const me = await newMember()
    const guide = nextGuide++
    for (let i = 0; i < 5; i++) await publish(me.headers, guide, `c${i}`)

    const sixth = await post(me.headers, { guideId: guide, body: 'sexto' })

    expect(sixth.status).toBe(429)
    expect(sixth.headers.get('retry-after')).toBe('3600')
    clock += 60 * 60_000
    expect((await post(me.headers, { guideId: guide, body: 'otra hora' })).status).toBe(201)
  })

  it('un miembro bloqueado no comenta (403 blocked) y la guía se lo dice', async () => {
    const me = await newMember()
    await blockMember(payload.db.drizzle, me.id, 'panel-1')

    const response = await post(me.headers, { guideId: PUBLISHED, body: 'hola' })

    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ error: 'blocked' })
    expect((await (await list(PUBLISHED, me.headers)).json()).viewer.canWrite).toBe(false)
  })
})

describe('PATCH y DELETE /api/comentarios/[id] (S20.4)', () => {
  it('el autor edita en 15 minutos; luego 409; otro miembro, 404', async () => {
    const me = await newMember()
    const other = await newMember()
    const id = await publish(me.headers, nextGuide++)

    const ok = await patch(me.headers, id, { body: 'Corregido' })
    expect(ok.status).toBe(200)
    expect((await ok.json()).comment).toMatchObject({ id, body: 'Corregido' })
    expect((await patch(other.headers, id, { body: 'X' })).status).toBe(404)
    clock += EDIT_WINDOW_MS
    const late = await patch(me.headers, id, { body: 'Tarde' })
    expect(late.status).toBe(409)
    expect(await late.json()).toEqual({ error: 'edit_window_closed' })
  })

  it('editar y borrar tienen su propio límite: el progreso agotado no los frena', async () => {
    const me = await newMember()
    const id = await publish(me.headers, nextGuide++)
    for (let i = 0; i <= RATE_LIMIT_MAX; i++) await takeRateLimit(payload.db.drizzle, me.id, clock)

    expect((await patch(me.headers, id, { body: 'Aún puedo' })).status).toBe(200)
    for (let i = 1; i < EDIT_LIMIT.max; i++) await patch(me.headers, id, { body: `Cambio ${i}` })
    const limited = await patch(me.headers, id, { body: 'Demasiados' })
    expect(limited.status).toBe(429)
    expect(limited.headers.get('retry-after')).toBeTruthy()
    expect((await remove(me.headers, id)).status).toBe(429)
  })

  it('el autor borra cuando quiera; otro miembro o un id raro, 404', async () => {
    const me = await newMember()
    const other = await newMember()
    const guide = nextGuide++
    const id = await publish(me.headers, guide)

    expect((await remove(other.headers, id)).status).toBe(404)
    expect((await remove(me.headers, 'no-es-un-uuid')).status).toBe(404)
    expect((await remove(me.headers, id)).status).toBe(204)
    expect((await (await list(guide)).json()).comments).toEqual([])
  })
})

describe('POST /api/comentarios/[id]/reporte (S20.1, S20.7)', () => {
  it('reportar es idempotente, el propio da 403 y con 3 se oculta', async () => {
    const author = await newMember()
    const guide = nextGuide++
    const id = await publish(author.headers, guide)
    const [a, b, c] = [await newMember(), await newMember(), await newMember()]

    expect((await report(author.headers, id, 'spam')).status).toBe(403)
    expect((await report(a.headers, id, 'nada')).status).toBe(400)
    expect((await report(a.headers, id, 'spam')).status).toBe(204)
    expect((await report(a.headers, id, 'spam')).status).toBe(204)
    expect((await report(b.headers, id, 'offensive')).status).toBe(204)
    const seen = await (await list(guide, a.headers)).json()
    expect(seen.comments[0]).toMatchObject({ id, reported: true })

    expect((await report(c.headers, id, 'other')).status).toBe(204)

    expect((await (await list(guide)).json()).comments).toEqual([])
    expect((await report(a.headers, id, 'spam')).status).toBe(404)
  })
})
