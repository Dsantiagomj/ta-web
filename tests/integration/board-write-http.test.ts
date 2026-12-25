import { randomUUID } from 'node:crypto'

import { and, eq, sql } from '@payloadcms/db-postgres/drizzle'
import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  handleBoardChange,
  handleBoardDelete,
  handleBoardList,
  handleBoardMessage,
  handleBoardPost,
  handleBoardPublish,
  handleBoardSeen,
  type BoardDeps,
} from '@/lib/board/http'
import type { BoardPlaces } from '@/lib/board/places'
import { BOARD_LIMITS, CLOSED_THREAD_MS, POST_TTL_MS, REPORTED_WAIT_MS } from '@/lib/board/rules'
import { sweep } from '@/lib/board/write'
import { getAccount } from '@/lib/members/account'
import { deleteAccountData } from '@/lib/members/account-data'
import { createMemberAuth } from '@/lib/members/auth'
import {
  memberBlock,
  memberCommentBlock,
  memberEntitlement,
  memberMute,
  memberPost,
  memberPostMessage,
  memberPostPerson,
  memberPostReport,
  memberProfile,
} from '@/lib/members/schema'

import { boardFixtures, type Person } from './fixtures/board'
import { startPayload } from './payload'

// Las escrituras del tablero (C1) por HTTP, con sesiones reales: publicar es de Premium, responder
// de cualquiera, y cada regla se prueba como la probaría quien quiere saltársela.
const captureException = vi.hoisted(() => vi.fn())
vi.mock('@sentry/nextjs', () => ({ captureException }))

const ORIGIN = 'http://localhost:3000'
const ENV = {
  BETTER_AUTH_SECRET: 'secreto-de-pruebas-de-integracion-de-miembros-0123456789',
  BETTER_AUTH_URL: ORIGIN,
  MEMBERS_ENABLED: '1',
  BOARD_ENABLED: '1',
}
const DAY = 24 * 60 * 60_000

let payload: Payload
const db = () => payload.db.drizzle
const withSessions = () => createMemberAuth(db(), { env: ENV, plugins: [testUtils()] })
let auth: ReturnType<typeof withSessions>
const board = boardFixtures(() => payload)
/** El reloj de los manejadores; por defecto, el de verdad. */
let clock: () => number = Date.now

const REFS = Array.from({ length: 8 }, (_, n) => String(1_500_000_000 + n))
const [NIDAS] = REFS as [string]
const places: BoardPlaces = {
  targets: Object.fromEntries(
    REFS.map((ref, n) => [`dungeon:${ref}`, { name: `Mazmorra ${n}`, level: 200 }]),
  ),
  checklists: {},
  steps: {},
  guides: {},
}
const deps = (extra: Partial<BoardDeps> = {}): BoardDeps => ({
  auth,
  db: db(),
  env: ENV,
  now: () => clock(),
  places: async () => places,
  ...extra,
})

// Una sesión por persona: una cuenta gratis solo conserva las más nuevas.
const sessions = new Map<string, Promise<Headers>>()
const headersOf = (who: Person): Promise<Headers> => {
  const known =
    sessions.get(who.id) ??
    auth.$context.then(({ test }) => test.getAuthHeaders({ userId: who.id }))
  sessions.set(who.id, known)
  return known
}
async function request(
  method: string,
  who: Person | undefined,
  body?: unknown,
  extra: Record<string, string | null> = {},
) {
  const headers = new Headers(who && (await headersOf(who)))
  headers.set('origin', ORIGIN)
  if (body !== undefined) headers.set('content-type', 'application/json')
  for (const [name, value] of Object.entries(extra)) {
    if (value === null) headers.delete(name)
    else headers.set(name, value)
  }
  return new Request(`${ORIGIN}/api/tablero`, {
    method,
    headers,
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  })
}

type Card = {
  id: string
  state: string
  mine: boolean
  inside: boolean
  unread: boolean
  needed: number
  missing: number
  level: number
  expiresAt: string
  joined: { name: string; level: number | null }[]
}
type Answer = {
  status: number
  error?: string
  id?: string
  post?: Card & string
  conversation?: null | {
    messages: { body: string; createdAt: string; author: { name: string; level: number | null } }[]
    joined: { at: string }[]
    left: string[]
    removed: boolean
  }
  retryAfter: string | null
}
async function answerOf(response: Response): Promise<Answer> {
  const text = await response.text()
  expect(response.headers.get('cache-control')).toBe('private, no-store')
  return {
    ...(text ? JSON.parse(text) : {}),
    status: response.status,
    retryAfter: response.headers.get('retry-after'),
  }
}
const DRAFT = { kind: 'dungeon', ref: NIDAS, level: 200, needed: 3, body: 'Busco dos más' }
const publish = async (who: Person, body: object = {}) =>
  answerOf(await handleBoardPublish(await request('POST', who, { ...DRAFT, ...body }), deps()))
const change = async (who: Person, id: string, body: object) =>
  answerOf(await handleBoardChange(await request('PATCH', who, body), id, deps()))
const say = async (who: Person, id: string, body: object = {}) =>
  answerOf(
    await handleBoardMessage(
      await request('POST', who, { body: 'Me apunto', level: 190, ...body }),
      id,
      deps(),
    ),
  )
const remove = async (who: Person, id: string) =>
  answerOf(await handleBoardDelete(await request('DELETE', who), id, deps()))
const seen = async (who: Person, id: string, until: string) =>
  answerOf(await handleBoardSeen(await request('POST', who, { until }), id, deps()))
const read = async (who: Person, id: string) =>
  answerOf(await handleBoardPost(await request('GET', who), id, deps()))

const postsOf = (who: Person) =>
  db().select().from(memberPost).where(eq(memberPost.memberId, who.id))
const messagesIn = (postId: string) =>
  db().select().from(memberPostMessage).where(eq(memberPostMessage.postId, postId))
const peopleIn = (postId: string) =>
  db().select().from(memberPostPerson).where(eq(memberPostPerson.postId, postId))
const levelOf = async (who: Person) =>
  (await db().select().from(memberProfile).where(eq(memberProfile.id, who.profile)))[0]?.level
const mute = (who: Person, other: Person) =>
  db().insert(memberMute).values({ memberId: who.id, mutedId: other.id, profileId: other.profile })
// Solo el bloqueo, con la sesión aún viva: la cookie de una cerrada vale unos minutos más.
const PANEL_BLOCKS = [
  ['los comentarios', memberCommentBlock],
  ['la cuenta', memberBlock],
] as const
const panelBlock = async (who: Person, table: (typeof PANEL_BLOCKS)[number][1]) => {
  await headersOf(who)
  await db().insert(table).values({ memberId: who.id, blockedBy: 'prueba' })
}
const endPremium = (who: Person) =>
  db()
    .update(memberEntitlement)
    .set({ status: 'revoked' })
    .where(eq(memberEntitlement.memberId, who.id))
const premium = (name = 'Lin') => board.person(name, { premium: true })
/** Un anuncio que caducó hace estos días. */
const expired = (who: Person, days: number, values = {}) =>
  board.post(who, { createdAt: new Date(Date.now() - POST_TTL_MS - days * DAY), ...values })

beforeAll(async () => {
  payload = await startPayload()
  auth = withSessions()
})
beforeEach(async () => {
  clock = Date.now
  captureException.mockReset()
  await board.cleanup()
})
afterAll(async () => {
  await board.cleanup()
  await payload.destroy()
})

describe('lo común a las escrituras', () => {
  const id = randomUUID()
  const calls: [string, unknown, (request: Request, deps: BoardDeps) => Promise<Response>][] = [
    ['publicar', DRAFT, handleBoardPublish],
    ['cambiar', { action: 'full' }, (request, d) => handleBoardChange(request, id, d)],
    ['borrar', undefined, (request, d) => handleBoardDelete(request, id, d)],
    ['responder', { body: 'Hola' }, (request, d) => handleBoardMessage(request, id, d)],
    ['marcar', { until: '2026-12-23' }, (request, d) => handleBoardSeen(request, id, d)],
  ]
  const methods: Record<string, string> = { cambiar: 'PATCH', borrar: 'DELETE' }

  it.each(calls)('%s: apagado 404, otro Origin 403, sin sesión 401', async (name, body, call) => {
    const who = await premium()
    const method = methods[name] ?? 'POST'
    const status = async (request: Request, extra: Partial<BoardDeps> = {}) =>
      (await call(request, deps(extra))).status
    const off = { env: { ...ENV, BOARD_ENABLED: '' } }
    expect(await status(await request(method, who, body), off)).toBe(404)
    for (const origin of ['https://otro.test', null, 'null']) {
      expect(await status(await request(method, who, body, { origin }))).toBe(403)
    }
    expect(await status(await request(method, undefined, body))).toBe(401)
    expect(await postsOf(who)).toEqual([])
  })

  it.each(calls.filter(([, body]) => body))('%s: solo un JSON con sus campos', async (...args) => {
    const [name, body, call] = args
    const who = await premium()
    const method = methods[name] ?? 'POST'
    const status = async (sent: unknown, extra = {}) =>
      (await call(await request(method, who, sent, extra), deps())).status
    expect(await status(body, { 'content-type': 'text/plain' })).toBe(415)
    expect(await status('x'.repeat(9000))).toBe(413)
    expect(await status('{')).toBe(400)
    expect(await status([])).toBe(400)
    expect(await status({ ...(body as object), memberId: 'otro' })).toBe(400)
  })
})

describe('publicar', () => {
  it('con Premium: sale 3 días, con su autor dentro', async () => {
    const lin = await premium()
    clock = () => 1_900_000_000_000
    const { status, post, conversation } = await publish(lin)
    expect(status).toBe(201)
    expect(post).toMatchObject({
      state: 'open',
      mine: true,
      inside: true,
      needed: 3,
      missing: 3,
      level: 200,
      target: { kind: 'dungeon', ref: NIDAS, name: 'Mazmorra 0' },
      author: { id: lin.profile, name: 'Lin', level: 200 },
      expiresAt: new Date(1_900_000_000_000 + POST_TTL_MS).toISOString(),
    })
    expect(conversation).toMatchObject({ messages: [], joined: [] })
    const [row] = await postsOf(lin)
    expect(row).toMatchObject({ targetName: 'Mazmorra 0', server: 'Tal Kasha' })
  })

  it('una cuenta gratis, o con el Premium terminado, no puede ni llamando directo', async () => {
    const free = await board.person('Gratis')
    const lapsed = await premium('Antes')
    await endPremium(lapsed)
    for (const who of [free, lapsed]) {
      expect(await publish(who)).toMatchObject({ status: 403, error: 'premium_required' })
      expect(await postsOf(who)).toEqual([])
      expect(await levelOf(who)).toBeNull()
    }
  })

  it.each(PANEL_BLOCKS)('con un bloqueo del panel en %s no publica', async (_, table) => {
    const lin = await premium()
    await panelBlock(lin, table)
    expect(await publish(lin)).toMatchObject({ status: 403, error: 'blocked' })
    expect(await postsOf(lin)).toEqual([])
  })

  it('hace falta un personaje suyo, con clase y servidor', async () => {
    const [lin, kiwi] = [await premium(), await premium('Kiwi')]
    for (const profileId of [kiwi.profile, randomUUID(), 'x']) {
      expect(await publish(lin, { profileId })).toMatchObject({
        status: 409,
        error: 'character_required',
      })
    }
    const blank = await board.person('Nuevo', { premium: true, breedId: null })
    expect(await publish(blank)).toMatchObject({ status: 409, error: 'character_required' })
    const adrift = await board.person('Sin servidor', { premium: true, server: null })
    expect(await publish(adrift)).toMatchObject({ status: 409, error: 'server_required' })
  })

  it('pide el nivel una vez, lo guarda con el personaje y deja corregirlo', async () => {
    const lin = await premium()
    expect(await publish(lin, { level: undefined })).toMatchObject({
      status: 409,
      error: 'level_required',
    })
    expect((await publish(lin, { level: 187 })).status).toBe(201)
    expect(await levelOf(lin)).toBe(187)
    const me = await getAccount(await headersOf(lin), { auth, db: db(), env: ENV })
    expect(me).toMatchObject({ board: { levels: { [lin.profile]: 187 } } })
    // La siguiente vez ya no hace falta decirlo.
    const next = await publish(lin, { ref: REFS[1], level: undefined })
    expect(next).toMatchObject({ status: 201, post: { level: 187 } })
    expect(await publish(lin, { ref: REFS[2], level: 188 })).toMatchObject({ post: { level: 188 } })
    expect(await levelOf(lin)).toBe(188)
    // El anuncio de antes dice el nivel de cuando se publicó.
    expect((await read(lin, next.post!.id)).post?.level).toBe(187)
  })

  it.each([
    [{ level: 0 }],
    [{ level: 201 }],
    [{ level: '200' }],
    [{ needed: 0 }],
    [{ needed: 8 }],
    [{ body: 'x'.repeat(281) }],
    [{ body: 5 }],
    [{ kind: 'guild' }],
    [{ ref: 'x' }],
    [{ profileId: 7 }],
  ])('rechaza %o', async (body) => {
    const lin = await premium()
    expect(await publish(lin, body)).toMatchObject({ status: 400, error: 'bad_request' })
    expect(await postsOf(lin)).toEqual([])
  })

  it('un destino que no está publicado es un 404', async () => {
    const lin = await premium()
    for (const target of [{ ref: '9' }, { kind: 'step', ref: randomUUID() }]) {
      expect(await publish(lin, target)).toMatchObject({ status: 404, error: 'unknown_target' })
    }
  })

  it('uno por destino y servidor: el segundo dice cuál ya tiene', async () => {
    const lin = await premium()
    const first = await publish(lin)
    const again = await publish(lin)
    expect(again).toMatchObject({ status: 409, error: 'already_posted', post: first.post!.id })
    await change(lin, first.post!.id, { action: 'full' })
    expect(await publish(lin)).toMatchObject({ status: 409, error: 'already_posted' })
    await remove(lin, first.post!.id)
    expect((await publish(lin)).status).toBe(201)
  })

  it('hasta 5 abiertos; los caducados y los completos no cuentan', async () => {
    const lin = await premium()
    await expired(lin, 1)
    await board.post(lin, { status: 'full', targetRef: '7' })
    for (const ref of REFS.slice(0, 5)) await board.post(lin, { targetRef: ref })
    expect(await publish(lin, { ref: REFS[5] })).toMatchObject({
      status: 409,
      error: 'too_many_open',
    })
  })

  it('dos a la vez con 4 abiertos: entra uno', async () => {
    const lin = await premium()
    for (const ref of REFS.slice(0, 4)) await board.post(lin, { targetRef: ref })
    const both = await Promise.all([publish(lin, { ref: REFS[4] }), publish(lin, { ref: REFS[5] })])
    expect(both.map((one) => one.status).sort()).toEqual([201, 409])
    expect(await postsOf(lin)).toHaveLength(5)
  })

  it('el tope del día solo cuenta lo publicado', async () => {
    const lin = await premium()
    await publish(lin)
    for (let n = 0; n < 6; n++) expect((await publish(lin)).error).toBe('already_posted')
    for (const ref of REFS.slice(1, BOARD_LIMITS.publish.max)) {
      const { status, post } = await publish(lin, { ref })
      expect(status).toBe(201)
      await remove(lin, post!.id)
    }
    expect(await publish(lin, { ref: REFS[6] })).toMatchObject({
      status: 429,
      error: 'rate_limited',
      retryAfter: String(BOARD_LIMITS.publish.windowMs / 1000),
    })
  })
})

describe('lo que hace su autor', () => {
  it('nadie más lo cambia ni lo borra, y no se distingue de uno que no existe', async () => {
    const [lin, kiwi] = [await premium(), await premium('Kiwi')]
    const post = await board.post(lin)
    await board.message(post.id, kiwi, 'Hola')
    for (const id of [post.id, randomUUID(), 'x']) {
      for (const action of ['renew', 'full', 'reopen']) {
        expect(await change(kiwi, id, { action })).toMatchObject({ status: 404 })
      }
      const join = { action: 'join', personId: kiwi.profile }
      expect((await change(kiwi, id, join)).status).toBe(404)
      expect((await remove(kiwi, id)).status).toBe(404)
    }
    expect(await postsOf(lin)).toEqual([post])
  })

  it.each(PANEL_BLOCKS)('con un bloqueo del panel en %s solo lo borra', async (_, table) => {
    const lin = await premium()
    const post = await board.post(lin)
    await panelBlock(lin, table)
    for (const action of ['renew', 'full', 'reopen']) {
      expect(await change(lin, post.id, { action })).toMatchObject({
        status: 403,
        error: 'blocked',
      })
    }
    expect(await postsOf(lin)).toEqual([post])
    expect((await remove(lin, post.id)).status).toBe(204)
    expect(await postsOf(lin)).toEqual([])
  })

  it('renovar da 3 días desde ahora, también recién caducado, y pide Premium', async () => {
    const lin = await premium()
    const post = await expired(lin, 6)
    const now = Date.now()
    clock = () => now
    expect(await change(lin, post.id, { action: 'renew' })).toMatchObject({
      status: 200,
      post: { state: 'open', expiresAt: new Date(now + POST_TTL_MS).toISOString() },
    })
    await endPremium(lin)
    clock = () => now + DAY
    expect(await change(lin, post.id, { action: 'renew' })).toMatchObject({
      status: 403,
      error: 'premium_required',
    })
    // Lo conserva hasta que caduque, y lo demás lo sigue pudiendo hacer.
    expect(await change(lin, post.id, { action: 'full' })).toMatchObject({
      status: 200,
      post: { state: 'full', expiresAt: new Date(now + POST_TTL_MS).toISOString() },
    })
  })

  it('renovar uno caducado cuenta como abrirlo: ni pasa de 5 ni repite destino', async () => {
    const lin = await premium()
    const old = await expired(lin, 1, { targetRef: REFS[6] })
    const twin = await board.post(lin, { targetRef: REFS[6] })
    expect(await change(lin, old.id, { action: 'renew' })).toMatchObject({
      status: 409,
      error: 'already_posted',
      post: twin.id,
    })
    await remove(lin, twin.id)
    for (const ref of REFS.slice(0, 5)) await board.post(lin, { targetRef: ref })
    expect(await change(lin, old.id, { action: 'renew' })).toMatchObject({
      status: 409,
      error: 'too_many_open',
    })
    // Uno completo sigue completo al renovarlo: no ocupa sitio.
    await db().update(memberPost).set({ status: 'full' }).where(eq(memberPost.id, old.id))
    expect(await change(lin, old.id, { action: 'renew' })).toMatchObject({
      status: 200,
      post: { state: 'full' },
    })
  })

  it('a los 7 días de caducar ya no existe; antes, solo se renueva', async () => {
    const lin = await premium()
    const closed = await expired(lin, 1)
    for (const action of ['full', 'reopen']) {
      expect(await change(lin, closed.id, { action })).toMatchObject({
        status: 409,
        error: 'closed',
      })
    }
    const gone = await expired(lin, 7)
    expect((await change(lin, gone.id, { action: 'renew' })).status).toBe(404)
  })

  it('suma a quien respondió, y con el último el grupo queda completo', async () => {
    const [lin, kiwi, tormo, extra] = [
      await premium(),
      await board.person('Kiwi'),
      await board.person('Tormo'),
      await board.person('Bruma'),
    ]
    const post = await board.post(lin, { needed: 2 })
    for (const who of [kiwi, tormo, extra]) await say(who, post.id)
    const join = (who: Person) => change(lin, post.id, { action: 'join', personId: who.profile })
    expect(await join(kiwi)).toMatchObject({
      status: 200,
      post: { state: 'open', missing: 1, joined: [{ name: 'Kiwi', level: 190 }] },
    })
    // Repetirlo no gasta otra plaza.
    expect(await join(kiwi)).toMatchObject({ status: 200, post: { missing: 1 } })
    expect(await join(tormo)).toMatchObject({ post: { state: 'full', missing: 0 } })
    expect(await join(extra)).toMatchObject({ status: 409, error: 'full' })
    // Volver a abrir: hace falta uno más de los que van.
    expect(await change(lin, post.id, { action: 'reopen' })).toMatchObject({
      status: 200,
      post: { state: 'open', needed: 3, missing: 1 },
    })
    expect(await join(extra)).toMatchObject({ post: { state: 'full' } })
  })

  it('no suma a quien no respondió, a sí mismo ni a alguien con quien hay un bloqueo', async () => {
    const [lin, kiwi, stranger] = [
      await premium(),
      await board.person('Kiwi'),
      await board.person('Extraño'),
    ]
    const post = await board.post(lin)
    await say(kiwi, post.id)
    await mute(kiwi, lin)
    for (const personId of [stranger.profile, lin.profile, kiwi.profile, kiwi.id, 'x']) {
      expect((await change(lin, post.id, { action: 'join', personId })).status).toBe(404)
    }
    expect((await peopleIn(post.id)).filter((person) => person.joinedAt)).toEqual([])
  })

  it('quita del grupo sin bloquear: libera la plaza, y con el anuncio abierto sigue escribiendo', async () => {
    const [lin, kiwi, tormo] = [
      await premium(),
      await board.person('Kiwi'),
      await board.person('Tormo'),
    ]
    const post = await board.post(lin, { needed: 2 })
    for (const who of [kiwi, tormo]) await say(who, post.id)
    const act = (action: string, who: Person) =>
      change(lin, post.id, { action, personId: who.profile })
    await act('join', kiwi)
    expect((await read(kiwi, post.id)).conversation).toMatchObject({ left: [], removed: false })

    const at = Date.now() + 60_000
    clock = () => at
    expect(await act('remove', kiwi)).toMatchObject({
      status: 200,
      post: { state: 'open', needed: 2, missing: 2, joined: [] },
      conversation: { joined: [], left: [new Date(at).toISOString()], removed: false },
    })
    // Repetirlo no cambia nada, tampoco la hora.
    clock = () => at + 60_000
    expect(await act('remove', kiwi)).toMatchObject({
      status: 200,
      conversation: { left: [new Date(at).toISOString()] },
    })
    // Conserva la conversación; los demás ven que el grupo cambió, no quién salió.
    const mine = await read(kiwi, post.id)
    expect(mine.conversation).toMatchObject({ removed: true })
    expect(mine.conversation!.messages).toHaveLength(2)
    const other = await read(tormo, post.id)
    expect(other.conversation).toMatchObject({
      left: [new Date(at).toISOString()],
      removed: false,
    })
    expect((await say(kiwi, post.id)).status).toBe(201)
    // Y puede volver.
    expect(await act('join', kiwi)).toMatchObject({ post: { missing: 1 } })
    expect((await read(kiwi, post.id)).conversation).toMatchObject({
      left: [new Date(at).toISOString()],
      removed: false,
    })
  })

  it('un grupo completo sigue completo al quitar a alguien, que lee pero ya no escribe', async () => {
    const [lin, kiwi, tormo] = [
      await premium(),
      await board.person('Kiwi'),
      await board.person('Tormo'),
    ]
    const post = await board.post(lin, { needed: 1 })
    for (const who of [kiwi, tormo]) await say(who, post.id)
    const act = (action: string, who: Person) =>
      change(lin, post.id, { action, personId: who.profile })
    expect(await act('join', kiwi)).toMatchObject({ post: { state: 'full' } })
    expect(await act('remove', kiwi)).toMatchObject({
      status: 200,
      post: { state: 'full', missing: 1, joined: [] },
    })
    expect(await say(kiwi, post.id)).toMatchObject({ status: 409, error: 'full' })
    expect((await read(kiwi, post.id)).conversation).toMatchObject({ removed: true })
    // Quien respondió y nunca estuvo en el grupo sigue hablando, como antes.
    expect((await say(tormo, post.id)).status).toBe(201)
    // Abierto otra vez con la misma plaza, vuelve a escribir.
    expect(await change(lin, post.id, { action: 'reopen' })).toMatchObject({
      post: { state: 'open', needed: 1, missing: 1 },
    })
    expect((await say(kiwi, post.id)).status).toBe(201)
  })

  it('solo su autor quita a alguien, nunca a sí mismo ni a quien no está; caducado, a nadie', async () => {
    const [lin, kiwi, tormo] = [
      await premium(),
      await board.person('Kiwi'),
      await board.person('Tormo'),
    ]
    const post = await board.post(lin)
    for (const who of [kiwi, tormo]) await say(who, post.id)
    await change(lin, post.id, { action: 'join', personId: kiwi.profile })
    const drop = (who: Person, personId: string) =>
      change(who, post.id, { action: 'remove', personId })
    // Ni otro de la conversación ni quien va en el grupo.
    expect((await drop(tormo, kiwi.profile)).status).toBe(404)
    expect((await drop(kiwi, kiwi.profile)).status).toBe(404)
    const stranger = await board.person('Extraño')
    for (const personId of [lin.profile, stranger.profile, kiwi.id, 'x']) {
      expect((await drop(lin, personId)).status).toBe(404)
    }
    // Respondió, pero no iba: no hay nada que quitar ni que contar.
    expect(await drop(lin, tormo.profile)).toMatchObject({
      status: 200,
      conversation: { left: [], joined: [{}] },
    })
    clock = () => post.expiresAt.getTime()
    expect(await drop(lin, kiwi.profile)).toMatchObject({ status: 409, error: 'closed' })
    expect((await peopleIn(post.id)).filter((person) => person.joinedAt)).toHaveLength(1)
  })

  it('un grupo de 8 no se vuelve a abrir, y abrir otro respeta el tope de 5', async () => {
    const lin = await premium()
    const group = await board.post(lin, { needed: 7, status: 'full' })
    for (let n = 0; n < 7; n++) {
      await board.message(group.id, await board.person(`P${n}`), 'Voy')
    }
    await db()
      .update(memberPostPerson)
      .set({ joinedAt: new Date() })
      .where(
        and(eq(memberPostPerson.postId, group.id), sql`${memberPostPerson.memberId} <> ${lin.id}`),
      )
    expect(await change(lin, group.id, { action: 'reopen' })).toMatchObject({
      status: 409,
      error: 'full',
    })
    const full = await board.post(lin, { status: 'full', targetRef: '7' })
    for (const ref of REFS.slice(0, 5)) await board.post(lin, { targetRef: ref })
    expect(await change(lin, full.id, { action: 'reopen' })).toMatchObject({
      status: 409,
      error: 'too_many_open',
    })
  })

  it.each([
    [{ action: 'delete' }],
    [{ action: 'join' }],
    [{ action: 'remove' }],
    [{ action: 'full', personId: 'x' }],
    [{}],
  ])('rechaza %o', async (body) => {
    const lin = await premium()
    const post = await board.post(lin)
    expect((await change(lin, post.id, body)).status).toBe(400)
  })
})

describe('responder', () => {
  it('cualquier cuenta: entra en la conversación, ve lo anterior y dice su nivel una vez', async () => {
    const [lin, kiwi, tormo] = [
      await premium(),
      await board.person('Kiwi'),
      await board.person('Tormo'),
    ]
    const post = await board.post(lin)
    await say(kiwi, post.id, { body: 'Antes' })
    expect(await say(tormo, post.id, { level: undefined })).toMatchObject({
      status: 409,
      error: 'level_required',
    })
    const answer = await say(tormo, post.id, { body: 'Yo también', level: 150 })
    expect(answer).toMatchObject({ status: 201, post: { inside: true, mine: false } })
    expect(answer.conversation?.messages).toMatchObject([
      { body: 'Antes', author: { name: 'Kiwi', level: 190 } },
      { body: 'Yo también', author: { name: 'Tormo', level: 150 } },
    ])
    expect(await levelOf(tormo)).toBe(150)
    expect((await say(tormo, post.id, { level: undefined })).status).toBe(201)
    expect((await say(tormo, post.id, { level: 151 })).status).toBe(201)
    expect(await levelOf(tormo)).toBe(151)
    expect((await read(lin, post.id)).post).toMatchObject({ unread: true })
  })

  it('se escribe siempre con el personaje de la primera vez, y nunca con uno ajeno', async () => {
    const [lin, kiwi] = [await premium(), await board.person('Kiwi')]
    const [second] = await db()
      .insert(memberProfile)
      .values({ memberId: kiwi.id, name: 'Kiwi dos', breedId: 2 })
      .returning()
    const post = await board.post(lin)
    expect(await say(kiwi, post.id, { profileId: lin.profile })).toMatchObject({
      status: 409,
      error: 'character_required',
    })
    await say(kiwi, post.id, { profileId: second!.id })
    // El nivel de uno no acaba en otro, ni diciendo uno que no es ninguno.
    for (const profileId of [kiwi.profile, '']) {
      expect(await say(kiwi, post.id, { profileId, level: 60 })).toMatchObject({
        status: 409,
        error: 'character_fixed',
      })
    }
    const { conversation } = await say(kiwi, post.id, { profileId: second!.id, level: undefined })
    expect(conversation?.messages.map((one) => one.author)).toMatchObject([
      { name: 'Kiwi dos', level: 190 },
      { name: 'Kiwi dos', level: 190 },
    ])
    expect(await levelOf(kiwi)).toBeNull()
  })

  it('a uno completo solo le escriben quienes ya estaban', async () => {
    const [lin, kiwi, late] = [
      await premium(),
      await board.person('Kiwi'),
      await board.person('Tarde'),
    ]
    const post = await board.post(lin)
    await say(kiwi, post.id)
    await change(lin, post.id, { action: 'full' })
    expect(await say(late, post.id)).toMatchObject({ status: 409, error: 'full' })
    expect((await say(kiwi, post.id)).status).toBe(201)
    expect((await say(lin, post.id)).status).toBe(201)
    expect(await peopleIn(post.id)).toHaveLength(2)
  })

  it('caducado: cerrado para su gente, inexistente para los demás', async () => {
    const [lin, kiwi, stranger] = [
      await premium(),
      await board.person('Kiwi'),
      await board.person('Extraño'),
    ]
    const post = await expired(lin, 1)
    await board.message(post.id, kiwi, 'Hola')
    expect(await say(kiwi, post.id)).toMatchObject({ status: 409, error: 'closed' })
    expect(await say(lin, post.id)).toMatchObject({ status: 409, error: 'closed' })
    expect(await say(stranger, post.id)).toMatchObject({ status: 404, error: 'not_found' })
    expect(await messagesIn(post.id)).toHaveLength(1)
  })

  it('con un bloqueo en cualquier sentido, oculto o inventado: el mismo 404', async () => {
    const [lin, kiwi, tormo] = [
      await premium(),
      await board.person('Kiwi'),
      await board.person('Tormo'),
    ]
    const post = await board.post(lin)
    await say(kiwi, post.id)
    await mute(lin, kiwi)
    await mute(tormo, lin)
    const hidden = await board.post(lin, { hiddenBy: 'moderator' })
    for (const [who, id] of [
      [kiwi, post.id],
      [tormo, post.id],
      [tormo, hidden.id],
      [lin, hidden.id],
      [tormo, randomUUID()],
      [tormo, 'x'],
    ] as const) {
      expect(await say(who, id)).toMatchObject({ status: 404, error: 'not_found' })
    }
    expect(await messagesIn(post.id)).toHaveLength(1)
    expect(await messagesIn(hidden.id)).toEqual([])
  })

  it.each(PANEL_BLOCKS)('con un bloqueo del panel en %s no responde', async (_, table) => {
    const [lin, kiwi] = [await premium(), await board.person('Kiwi')]
    const post = await board.post(lin)
    await panelBlock(kiwi, table)
    expect(await say(kiwi, post.id)).toMatchObject({ status: 403, error: 'blocked' })
    expect(await peopleIn(post.id)).toHaveLength(1)
  })

  it('sin texto, demasiado largo o con un nivel imposible: 400', async () => {
    const [lin, kiwi] = [await premium(), await board.person('Kiwi')]
    const post = await board.post(lin)
    for (const body of [
      { body: '  ' },
      { body: 'x'.repeat(501) },
      { level: 0 },
      { profileId: 1 },
    ]) {
      expect((await say(kiwi, post.id, body)).status).toBe(400)
    }
    expect(await messagesIn(post.id)).toEqual([])
  })

  it('30 mensajes por hora', async () => {
    const [lin, kiwi] = [await premium(), await board.person('Kiwi')]
    const post = await board.post(lin)
    const now = Date.now()
    clock = () => now
    for (let n = 0; n < BOARD_LIMITS.message.max; n++) {
      expect((await say(kiwi, post.id)).status).toBe(201)
    }
    expect(await say(kiwi, post.id)).toMatchObject({ status: 429, retryAfter: '3600' })
    clock = () => now + BOARD_LIMITS.message.windowMs
    expect((await say(kiwi, post.id)).status).toBe(201)
  })
})

describe('lo escrito, escrito está', () => {
  it('si releerlo falla, responde que salió bien: repetirlo lo mandaría dos veces', async () => {
    const [lin, kiwi] = [await premium(), await board.person('Kiwi')]
    const post = await board.post(lin)
    const broken = deps({ places: () => Promise.reject(new Error('sin sitios')) })
    const answer = await answerOf(
      await handleBoardMessage(
        await request('POST', kiwi, { body: 'Me apunto', level: 190 }),
        post.id,
        broken,
      ),
    )
    expect(answer).toMatchObject({ status: 201, id: post.id })
    expect(await messagesIn(post.id)).toHaveLength(1)
    expect(captureException).toHaveBeenCalledOnce()
  })
})

describe('a la vez', () => {
  it('dos respuestas de la misma persona: una entrada y dos mensajes', async () => {
    const [lin, kiwi] = [await premium(), await board.person('Kiwi')]
    const post = await board.post(lin)
    const both = await Promise.all([say(kiwi, post.id), say(kiwi, post.id)])
    expect(both.map((one) => one.status)).toEqual([201, 201])
    expect(await peopleIn(post.id)).toHaveLength(2)
    expect(await messagesIn(post.id)).toHaveLength(2)
  })

  it('dos personas responden a la vez por primera vez: entran las dos, cada una con lo suyo', async () => {
    const [lin, kiwi, tormo] = [
      await premium(),
      await board.person('Kiwi'),
      await board.person('Tormo'),
    ]
    const post = await board.post(lin)
    const both = await Promise.all([say(kiwi, post.id), say(tormo, post.id)])
    expect(both.map((one) => one.status)).toEqual([201, 201])
    expect((await peopleIn(post.id)).map((one) => one.profileId).sort()).toEqual(
      [lin, kiwi, tormo].map((one) => one.profile).sort(),
    )
    expect(await messagesIn(post.id)).toHaveLength(2)
  })

  it('dos sumas a la vez para la última plaza: entra una', async () => {
    const [lin, kiwi, tormo] = [
      await premium(),
      await board.person('Kiwi'),
      await board.person('Tormo'),
    ]
    const post = await board.post(lin, { needed: 1 })
    await say(kiwi, post.id)
    await say(tormo, post.id)
    const both = await Promise.all(
      [kiwi, tormo].map((who) => change(lin, post.id, { action: 'join', personId: who.profile })),
    )
    expect(both.map((one) => one.status).sort()).toEqual([200, 409])
    expect((await peopleIn(post.id)).filter((person) => person.joinedAt)).toHaveLength(1)
  })

  /** Retiene la fila del anuncio mientras `during` ocurre. */
  const holding = (postId: string, during: () => Promise<void>) =>
    db().transaction(async (tx) => {
      await tx.select().from(memberPost).where(eq(memberPost.id, postId)).for('update')
      await during()
    })
  /** Cuántas consultas esperan a un cerrojo. */
  const waiting = async () => {
    const { rows } = await db().execute(
      sql`select count(*)::int as n from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`,
    )
    return (rows[0] as { n: number }).n
  }

  it('una respuesta que esperaba cuando el anuncio caducó no entra', async () => {
    const [lin, kiwi] = [await premium(), await board.person('Kiwi')]
    const post = await board.post(lin)
    let late: Promise<Answer>
    await holding(post.id, async () => {
      late = say(kiwi, post.id)
      await vi.waitFor(async () => expect(await waiting()).toBe(1))
      clock = () => post.expiresAt.getTime()
    })
    expect(await late!).toMatchObject({ status: 404 })
    expect(await messagesIn(post.id)).toEqual([])
    // Un milisegundo antes sí.
    clock = () => post.expiresAt.getTime() - 1
    expect((await say(kiwi, post.id)).status).toBe(201)
  })

  it('una respuesta mientras el autor lo da por completo no entra', async () => {
    const [lin, kiwi] = [await premium(), await board.person('Kiwi')]
    const post = await board.post(lin)
    let late: Promise<Answer>
    await db().transaction(async (tx) => {
      await tx.update(memberPost).set({ status: 'full' }).where(eq(memberPost.id, post.id))
      late = say(kiwi, post.id)
      await vi.waitFor(async () => expect(await waiting()).toBe(1))
    })
    expect(await late!).toMatchObject({ status: 409, error: 'full' })
  })

  it('quitar y sumar a la misma persona: queda dentro o fuera, sin errores ni plazas perdidas', async () => {
    for (let round = 0; round < 4; round++) {
      const [lin, kiwi] = [await premium(), await board.person('Kiwi')]
      const post = await board.post(lin)
      await say(kiwi, post.id)
      const act = (action: string) => change(lin, post.id, { action, personId: kiwi.profile })
      await act('join')
      const both = await Promise.all([act('remove'), act('join')])
      expect(both.map((one) => one.status)).toEqual([200, 200])
      const { post: card, conversation } = await read(lin, post.id)
      const [him] = (await peopleIn(post.id)).filter((person) => person.memberId === kiwi.id)
      expect(card!.missing).toBe(him!.joinedAt ? 2 : 3)
      expect(conversation!.joined).toHaveLength(him!.joinedAt ? 1 : 0)
    }
  })

  it('un mensaje de alguien a quien están quitando de un grupo completo no entra', async () => {
    const [lin, kiwi] = [await premium(), await board.person('Kiwi')]
    const post = await board.post(lin, { needed: 1 })
    await say(kiwi, post.id)
    await change(lin, post.id, { action: 'join', personId: kiwi.profile })
    let removal: Promise<Answer>
    let late: Promise<Answer>
    await holding(post.id, async () => {
      removal = change(lin, post.id, { action: 'remove', personId: kiwi.profile })
      await vi.waitFor(async () => expect(await waiting()).toBe(1))
      late = say(kiwi, post.id)
      await vi.waitFor(async () => expect(await waiting()).toBe(2))
    })
    expect((await removal!).status).toBe(200)
    expect(await late!).toMatchObject({ status: 409, error: 'full' })
    expect(await messagesIn(post.id)).toHaveLength(1)
  })

  it('una cuenta que se borra mientras le responden, responde o publica: sin errores ni restos', async () => {
    for (let round = 0; round < 4; round++) {
      const [lin, kiwi] = [await premium(), await board.person('Kiwi')]
      const post = await board.post(lin)
      await say(kiwi, post.id)
      const leaver = round % 2 ? lin : kiwi
      await Promise.all([lin, kiwi].map(headersOf))
      const [answers] = await Promise.all([
        Promise.all([
          say(kiwi, post.id),
          say(lin, post.id),
          publish(lin),
          change(lin, post.id, { action: 'join', personId: kiwi.profile }),
          remove(lin, post.id),
        ]),
        deleteAccountData(db(), { memberId: leaver.id, email: leaver.email, rateKeys: [] }),
      ])
      expect(answers.map((one) => one.status).filter((status) => status >= 500)).toEqual([])
      expect(await postsOf(leaver)).toEqual([])
      const left = await db()
        .select()
        .from(memberPostMessage)
        .where(eq(memberPostMessage.memberId, leaver.id))
      expect(left).toEqual([])
    }
    expect(captureException).not.toHaveBeenCalled()
  })
})

describe('marcar como leído', () => {
  it('hasta el último mensaje visto; el que llegó después sigue sin leer', async () => {
    const [lin, kiwi] = [await premium(), await board.person('Kiwi')]
    const start = Date.now()
    const post = await board.post(lin, { createdAt: new Date(start - 5000) })
    await db()
      .update(memberPostPerson)
      .set({ lastReadAt: new Date(start - 5000) })
      .where(eq(memberPostPerson.postId, post.id))
    const at = (ms: number) => new Date(start + ms)
    await board.message(post.id, kiwi, 'Uno', { createdAt: at(-3000) })
    await board.message(post.id, kiwi, 'Dos', { createdAt: at(-2000) })
    expect((await seen(lin, post.id, at(-3000).toISOString())).status).toBe(204)
    expect((await read(lin, post.id)).post?.unread).toBe(true)
    expect((await seen(lin, post.id, at(-2000).toISOString())).status).toBe(204)
    expect((await read(lin, post.id)).post?.unread).toBe(false)
    // Ni vuelve atrás ni da por leído lo que aún no llega.
    await seen(lin, post.id, at(-4000).toISOString())
    expect((await read(lin, post.id)).post?.unread).toBe(false)
    clock = () => start
    await seen(lin, post.id, at(DAY).toISOString())
    const [me] = (await peopleIn(post.id)).filter((person) => person.memberId === lin.id)
    expect(me!.lastReadAt.getTime()).toBe(start)
  })

  it('solo quien está en la conversación', async () => {
    const [lin, stranger] = [await premium(), await board.person('Extraño')]
    const post = await board.post(lin)
    const now = new Date().toISOString()
    for (const id of [post.id, randomUUID(), 'x']) {
      expect((await seen(stranger, id, now)).status).toBe(404)
    }
    // Ni quien estaba, si ya no lo puede leer: el mismo 404 que da leerlo.
    const kiwi = await board.person('Kiwi')
    const hidden = await board.post(lin, { hiddenBy: 'moderator' })
    const gone = await expired(lin, 7)
    for (const id of [hidden.id, gone.id]) expect((await seen(lin, id, now)).status).toBe(404)
    await say(kiwi, post.id)
    await mute(lin, kiwi)
    expect((await seen(kiwi, post.id, now)).status).toBe(404)
    for (const until of ['', 'ayer', '1969-01-01']) {
      expect((await seen(lin, post.id, until)).status).toBe(400)
    }
  })
})

describe('borrar y limpiar', () => {
  const report = (postId: string, who: Person, values = {}) =>
    db()
      .insert(memberPostReport)
      .values({ postId, reporterId: who.id, reason: 'offensive', ...values })

  it('borrarlo se lleva la conversación', async () => {
    const [lin, kiwi] = [await premium(), await board.person('Kiwi')]
    const post = await board.post(lin)
    await say(kiwi, post.id)
    expect((await remove(lin, post.id)).status).toBe(204)
    expect(await postsOf(lin)).toEqual([])
    expect((await read(kiwi, post.id)).status).toBe(404)
  })

  it.each(['el anuncio', 'un mensaje'])(
    'con %s reportado deja de existir para todos, pero espera a su revisión',
    async (what) => {
      const [lin, kiwi] = [await premium(), await board.person('Kiwi')]
      const post = await board.post(lin, { targetRef: NIDAS })
      const message = await board.message(post.id, lin, 'Algo feo')
      await board.message(post.id, kiwi, 'Hola')
      await report(post.id, kiwi, what === 'un mensaje' ? { messageId: message.id } : {})
      expect((await remove(lin, post.id)).status).toBe(204)
      expect(await postsOf(lin)).toMatchObject([{ hiddenBy: 'author' }])
      for (const who of [lin, kiwi]) expect((await read(who, post.id)).status).toBe(404)
      expect((await remove(lin, post.id)).status).toBe(404)
      // Ya no ocupa su sitio.
      expect((await publish(lin)).status).toBe(201)
    },
  )

  it('un reporte que el panel ya miró no lo retiene', async () => {
    const [lin, kiwi] = [await premium(), await board.person('Kiwi')]
    const now = Date.now()
    const post = await board.post(lin, { reportsClearedAt: new Date(now + 1000) })
    await report(post.id, kiwi, { createdAt: new Date(now) })
    await remove(lin, post.id)
    expect(await postsOf(lin)).toEqual([])
  })

  it('se borra a los 7 días de caducar; lo reportado, 30 después como mucho', async () => {
    const [lin, kiwi] = [await premium(), await board.person('Kiwi')]
    const now = Date.now()
    const ending = (ago: number, values = {}) =>
      board.post(lin, { expiresAt: new Date(now - ago), ...values })
    const [kept, gone, waits, over, seenOver] = [
      await ending(CLOSED_THREAD_MS - 1),
      await ending(CLOSED_THREAD_MS),
      await ending(CLOSED_THREAD_MS + REPORTED_WAIT_MS - 1, { hiddenBy: 'author' }),
      await ending(CLOSED_THREAD_MS + REPORTED_WAIT_MS),
      await ending(CLOSED_THREAD_MS, { hiddenBy: 'reports' }),
    ]
    await report(waits.id, kiwi)
    await report(over.id, kiwi)
    await sweep(db(), now)
    const left = (await postsOf(lin)).map((post) => post.id)
    expect(left.sort()).toEqual([kept.id, waits.id, seenOver.id].sort())
    expect(left).not.toContain(gone.id)
  })

  it('la limpieza va sola con el uso, aunque nadie publique, y un fallo suyo no estropea nada', async () => {
    const lin = await premium()
    await expired(lin, 8)
    // Lejos de cualquier limpieza de otra prueba: va como mucho una vez por hora.
    const later = Date.now() + 5000 * DAY
    const list = async (now: number, extra: Partial<BoardDeps> = {}) =>
      handleBoardList(await request('GET', lin), deps({ now: () => now, ...extra }))
    expect((await list(later)).status).toBe(200)
    expect(await postsOf(lin)).toEqual([])
    const again = await expired(lin, 8)
    await list(later + 60 * 60_000 - 1)
    expect((await postsOf(lin)).map((post) => post.id)).toEqual([again.id])
    await list(later + 60 * 60_000)
    expect(await postsOf(lin)).toEqual([])
    const broken = Object.create(db(), {
      delete: {
        value: () => {
          throw new Error('sin base')
        },
      },
    }) as ReturnType<typeof db>
    expect((await list(later + 120 * 60_000, { db: broken })).status).toBe(200)
    expect(captureException).toHaveBeenCalledOnce()
  })
})
