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
  handleMemberCommentsGet,
  type CommentsDeps,
} from '@/lib/comments/http'
import { commentRateKeys, EDIT_LIMIT, EDIT_WINDOW_MS } from '@/lib/comments/rules'
import { blockMember, createComment, moderateComment } from '@/lib/comments/store'
import { createMemberAuth } from '@/lib/members/auth'
import { memberBlock, memberProfile } from '@/lib/members/schema'
import { overLimit, SHARED_LIMIT } from '@/lib/members/rate-limit'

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

/** Un miembro con su personaje, «Lirelle»; `character: null`, sin él. */
async function newMember({
  character = { name: 'Lirelle', breedId: 12, gender: 'f' },
}: { character?: { name: string; breedId?: number; gender?: string } | null } = {}) {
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
  if (character) {
    await payload.db.drizzle
      .insert(memberProfile)
      .values({ memberId: saved.id, isDefault: true, ...character })
  }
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

/** El hilo público, el que guarda la CDN. */
const list = (guide: number | string, headers?: Headers, env?: Record<string, string>) =>
  handleCommentsGet(request('GET', `/api/comentarios?guide=${guide}`, headers), deps(env))
/** El hilo como lo ve un miembro. */
const mine = (guide: number | string, headers?: Headers, env?: Record<string, string>) =>
  handleMemberCommentsGet(
    request('GET', `/api/comentarios/miembro?guide=${guide}`, headers),
    deps(env),
  )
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

const EDGE = 'public, max-age=0, s-maxage=60'
const PRIVATE = 'private, no-store'

describe('GET /api/comentarios: el hilo público (SA-13)', () => {
  it('lo guarda la CDN un minuto y dice que nadie ha entrado', async () => {
    const response = await list(nextGuide++)

    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe(EDGE)
    expect(response.headers.get('set-cookie')).toBeNull()
    expect(await response.json()).toEqual({ comments: [], next: null, viewer: { signedIn: false } })
  })

  // La CDN no mira la cookie: la respuesta que guarda puede haberla pedido un miembro.
  it('es la misma para el autor, para quien lo reportó y para nadie: ni suyo ni reportado', async () => {
    const author = await newMember()
    const reporter = await newMember()
    const guide = nextGuide++
    const id = await publish(author.headers, guide)
    expect((await report(reporter.headers, id, 'spam')).status).toBe(204)

    const anonymous = await (await list(guide)).text()
    for (const { headers } of [author, reporter]) {
      const response = await list(guide, headers)
      expect(response.headers.get('cache-control')).toBe(EDGE)
      expect(response.headers.get('set-cookie')).toBeNull()
      expect(await response.text()).toBe(anonymous)
    }
    expect(JSON.parse(anonymous)).toMatchObject({
      comments: [{ id, mine: false, editable: false, reported: false }],
      viewer: { signedIn: false },
    })
  })

  // Sin stale-while-revalidate ni stale-if-error, el s-maxage es lo más que dura una copia.
  it('un comentario retirado sale del hilo al momento, y su copia no dura más del s-maxage', async () => {
    const author = await newMember()
    const guide = nextGuide++
    const hidden = await publish(author.headers, guide, 'Oculto')
    clock += 1000
    const deleted = await publish(author.headers, guide, 'Borrado')
    clock += 1000
    await publish(author.headers, guide, 'Bloqueado')
    const bodies = async () =>
      (await (await list(guide)).json()).comments.map((c: { body: string }) => c.body)

    await moderateComment(payload.db.drizzle, hidden, 'hide', clock)
    expect(await bodies()).toEqual(['Bloqueado', 'Borrado'])
    await moderateComment(payload.db.drizzle, deleted, 'delete', clock)
    expect(await bodies()).toEqual(['Bloqueado'])
    await blockMember(payload.db.drizzle, author.id, 'panel-1')
    expect(await bodies()).toEqual([])
    expect((await list(guide)).headers.get('cache-control')).not.toMatch(/stale/)
  })

  it('cerrado (apagado o en beta) es un 404 que no se guarda, también con sesión', async () => {
    const me = await newMember()
    for (const env of [
      { ...ENV, MEMBERS_ENABLED: '' },
      { ...ENV, MEMBERS_BETA: '1' },
    ]) {
      for (const headers of [undefined, me.headers]) {
        const response = await list(nextGuide, headers, env)
        expect(response.status).toBe(404)
        expect(response.headers.get('cache-control')).toBe(PRIVATE)
      }
    }
  })

  it('400 sin una guía válida, y un fallo es un 500: ninguno se guarda', async () => {
    const bad = await list('abc')
    expect(bad.status).toBe(400)
    expect(bad.headers.get('cache-control')).toBe(PRIVATE)
    expect(await bad.json()).toEqual({ error: 'invalid_guide' })

    const broken = await handleCommentsGet(request('GET', '/api/comentarios?guide=1'), {
      ...deps(),
      db: {} as never,
    })
    expect(broken.status).toBe(500)
    expect(broken.headers.get('cache-control')).toBe(PRIVATE)
  })

  it('un cursor o una guía hostiles nunca dan 500 (verificación de CMT-2)', async () => {
    const uuid = '00000000-0000-0000-0000-000000000000'
    for (const [query, status] of [
      [`guide=${PUBLISHED}&before=999999999999999_${uuid}`, 200],
      [`guide=${PUBLISHED}&before=0_${uuid}`, 200],
      [`guide=${PUBLISHED}&before=1'%3B--_${uuid}`, 200],
      [`guide=${PUBLISHED}&before=${'9'.repeat(400)}`, 200],
      [`guide=99999999999`, 400],
      [`guide=-1`, 400],
    ] as const) {
      const response = await handleCommentsGet(request('GET', `/api/comentarios?${query}`), deps())
      expect([query, response.status]).toEqual([query, status])
      expect(response.headers.get('cache-control')).toBe(status === 200 ? EDGE : PRIVATE)
    }
  })
})

describe('GET /api/comentarios/miembro: el hilo de quien ha entrado (SA-13)', () => {
  it('dice con qué nombre firma y si puede escribir, y nunca se guarda', async () => {
    const me = await newMember()

    const response = await mine(nextGuide++, me.headers)

    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe(PRIVATE)
    expect((await response.json()).viewer).toEqual({
      signedIn: true,
      canWrite: true,
      author: { name: 'Lirelle', head: '/img/game/cabezas/pandawa-mujer.webp' },
    })
  })

  it.each([
    ['sin personaje', null],
    ['con el provisional sin clase', { name: 'Principal' }],
  ])('%s, lee y dice que aún no puede firmar, sin el nombre de la cuenta', async (_, character) => {
    const me = await newMember({ character })

    const response = await mine(nextGuide++, me.headers)

    expect(await response.clone().text()).not.toContain('Aventurera')
    expect((await response.json()).viewer).toEqual({
      signedIn: true,
      canWrite: true,
      author: null,
    })
  })

  it('sin sesión, 401 sin comentarios; apagado, 404; guía inválida, 400: ninguno se guarda', async () => {
    const me = await newMember()
    const signedOut = await mine(PUBLISHED)
    expect(signedOut.status).toBe(401)
    expect(await signedOut.text()).toBe('')
    const off = await mine(PUBLISHED, me.headers, { ...ENV, MEMBERS_ENABLED: '' })
    expect(off.status).toBe(404)
    const bad = await mine('abc', me.headers)
    expect(bad.status).toBe(400)
    for (const response of [signedOut, off, bad]) {
      expect(response.headers.get('cache-control')).toBe(PRIVATE)
    }
  })

  it('en la beta lo lee quien tiene sesión', async () => {
    const me = await newMember()
    const response = await mine(nextGuide++, me.headers, { ...ENV, MEMBERS_BETA: '1' })
    expect(response.status).toBe(200)
    expect((await response.json()).viewer.signedIn).toBe(true)
  })
})

describe('comentarios de antes, de una cuenta sin personaje', () => {
  it.each([
    ['sin personaje', null],
    ['con el provisional sin clase', { name: 'Principal' }],
  ])(
    '%s: ni el hilo público ni el del miembro llevan el nombre de la cuenta',
    async (_, character) => {
      const author = await newMember({ character })
      const reader = await newMember()
      const guide = nextGuide++
      await createComment(
        payload.db.drizzle,
        { memberId: author.id, guideId: guide, body: 'De antes' },
        NOW,
      )

      for (const response of [
        await list(guide),
        await mine(guide, reader.headers),
        await mine(guide, author.headers),
      ]) {
        const text = await response.text()
        expect(text).not.toContain('Aventurera')
        expect(JSON.parse(text).comments).toMatchObject([
          { body: 'De antes', author: { name: 'Miembro', head: null } },
        ])
      }
    },
  )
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
    const page = await (await mine(guide, me.headers)).json()
    expect(page.comments).toMatchObject([{ mine: true, editable: true }])
    expect(page.comments.map((c: { id: string }) => c.id)).toEqual([comment.id])
  })

  it('sale con el nombre del personaje, nunca con el de la cuenta', async () => {
    const me = await newMember()
    const guide = nextGuide++

    const response = await post(me.headers, { guideId: guide, body: 'Llevad pan.' })

    const author = { name: 'Lirelle', head: '/img/game/cabezas/pandawa-mujer.webp' }
    expect((await response.json()).comment.author).toEqual(author)
    const thread = await list(guide)
    expect(await thread.clone().text()).not.toContain('Aventurera')
    expect((await thread.json()).comments).toMatchObject([{ author }])
  })

  it.each([
    ['sin personaje', null],
    ['con el provisional sin clase', { name: 'Principal' }],
  ])('%s, 409 character_required y no guarda nada; al crearlo, publica', async (_, character) => {
    const me = await newMember({ character })
    const guide = nextGuide++

    const refused = await post(me.headers, { guideId: guide, body: 'Llevad pan.' })

    expect(refused.status).toBe(409)
    expect(await refused.json()).toEqual({ error: 'character_required' })
    expect((await (await list(guide)).json()).comments).toEqual([])

    await payload.db.drizzle
      .insert(memberProfile)
      .values({ memberId: me.id, name: 'Lin', breedId: 12, gender: 'f', isDefault: !character })
    expect((await post(me.headers, { guideId: guide, body: 'Llevad pan.' })).status).toBe(201)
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
    expect(sixth.headers.get('cache-control')).toBe(PRIVATE)
    clock += 60 * 60_000
    expect((await post(me.headers, { guideId: guide, body: 'otra hora' })).status).toBe(201)
  })

  it('un miembro bloqueado no comenta (403 blocked) y la guía se lo dice', async () => {
    const me = await newMember()
    await blockMember(payload.db.drizzle, me.id, 'panel-1')

    const response = await post(me.headers, { guideId: PUBLISHED, body: 'hola' })

    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ error: 'blocked' })
    expect((await (await mine(PUBLISHED, me.headers)).json()).viewer.canWrite).toBe(false)
  })

  // La cookie de una sesión cerrada aún vale unos minutos: aquí, el bloqueo con la sesión viva.
  it('con la cuenta bloqueada entera, tampoco comenta ni edita', async () => {
    const me = await newMember()
    const guide = nextGuide++
    const id = await publish(me.headers, guide)
    await payload.db.drizzle.insert(memberBlock).values({ memberId: me.id })

    const refused = [
      await post(me.headers, { guideId: guide, body: 'hola' }),
      await patch(me.headers, id, { body: 'Otra cosa' }),
    ]

    for (const response of refused) {
      expect(response.status).toBe(403)
      expect(await response.json()).toEqual({ error: 'blocked' })
    }
    const { comments, viewer } = await (await mine(guide, me.headers)).json()
    expect(viewer.canWrite).toBe(false)
    expect(comments).toEqual([])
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
    for (let i = 0; i <= SHARED_LIMIT.max; i++) {
      await overLimit(payload.db.drizzle, me.id, SHARED_LIMIT, clock)
    }

    expect((await patch(me.headers, id, { body: 'Aún puedo' })).status).toBe(200)
    for (let i = 1; i < EDIT_LIMIT.max; i++) await patch(me.headers, id, { body: `Cambio ${i}` })
    const limited = await patch(me.headers, id, { body: 'Demasiados' })
    expect(limited.status).toBe(429)
    expect(limited.headers.get('retry-after')).toBeTruthy()
    expect(limited.headers.get('cache-control')).toBe(PRIVATE)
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
    const seen = await (await mine(guide, a.headers)).json()
    expect(seen.comments[0]).toMatchObject({ id, reported: true })

    expect((await report(c.headers, id, 'other')).status).toBe(204)

    expect((await (await list(guide)).json()).comments).toEqual([])
    expect((await report(a.headers, id, 'spam')).status).toBe(404)
  })
})

describe('los límites de uso de los comentarios', () => {
  it('commentRateKeys tiene todos los que se guardan: con la cuenta se borran', async () => {
    const [me, other] = [await newMember(), await newMember()]
    const guide = nextGuide++
    const own = await publish(me.headers, guide)
    const theirs = await publish(other.headers, guide)
    expect((await patch(me.headers, own, { body: 'Corregido' })).status).toBe(200)
    expect((await report(me.headers, theirs, 'spam')).status).toBe(204)

    const saved = await payload.db.drizzle.execute<{ key: string }>(
      sql`SELECT key FROM member_rate_limit WHERE key LIKE ${`%${me.id}%`}`,
    )
    expect(saved.rows.map((row) => row.key).sort()).toEqual(commentRateKeys(me.id).sort())
  })
})
