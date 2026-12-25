import { randomUUID } from 'node:crypto'

import { and, eq } from '@payloadcms/db-postgres/drizzle'
import { hashPassword } from 'better-auth/crypto'
import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { announce } from '@/lib/board/announce'
import {
  handleBoardChange,
  handleBoardDelete,
  handleBoardMessage,
  handleBoardMute,
  handleBoardNews,
  handleBoardReport,
  type BoardDeps,
} from '@/lib/board/http'
import type { BoardPlaces } from '@/lib/board/places'
import { blockMember as blockComments } from '@/lib/comments/store'
import { handleLive, type LiveDeps } from '@/lib/live/http'
import { connectionCount, MAX_TOTAL, openStream, reopen, shutDown } from '@/lib/live/hub'
import { getAccount } from '@/lib/members/account'
import { deleteAccountData } from '@/lib/members/account-data'
import { createMemberAuth } from '@/lib/members/auth'
import { blockMember } from '@/lib/members/device-report'
import {
  memberAccount,
  memberBlock,
  memberCommentBlock,
  memberMute,
  memberPost,
  memberPostMessage,
  memberSession,
} from '@/lib/members/schema'
import { trimFreeSessions } from '@/lib/members/session-limit'
import type { Drizzle } from '@/lib/members/viewer'

import { boardFixtures, type Person } from './fixtures/board'
import { fakeNetwork } from './fixtures/member-auth-harness'
import { startPayload } from './payload'

// Los avisos en vivo con sesiones y escrituras de verdad: a quién le llega cada cosa del tablero, a
// quién no, y cuándo se corta una conexión.
const { captureException, captureMessage } = vi.hoisted(() => ({
  captureException: vi.fn(),
  captureMessage: vi.fn(),
}))
vi.mock('@sentry/nextjs', () => ({ captureException, captureMessage }))

const ORIGIN = 'http://localhost:3000'
const ENV = {
  BETTER_AUTH_SECRET: 'secreto-de-pruebas-de-integracion-de-miembros-0123456789',
  BETTER_AUTH_URL: ORIGIN,
  MEMBERS_ENABLED: '1',
  BOARD_ENABLED: '1',
}

let payload: Payload
const db = () => payload.db.drizzle
const withSessions = () => createMemberAuth(db(), { env: ENV, plugins: [testUtils()] })
let auth: ReturnType<typeof withSessions>
const board = boardFixtures(() => payload)
const places: BoardPlaces = { targets: {}, checklists: {}, steps: {}, guides: {} }
const deps = (extra: Partial<BoardDeps> = {}): BoardDeps => ({
  auth,
  db: db(),
  env: ENV,
  places: async () => places,
  ...extra,
})

const newSession = async (who: Person): Promise<Headers> =>
  (await auth.$context).test.getAuthHeaders({ userId: who.id })
const sessions = new Map<string, Promise<Headers>>()
const headersOf = (who: Person) => {
  const known = sessions.get(who.id) ?? newSession(who)
  sessions.set(who.id, known)
  return known
}
const sessionOf = async (headers: Headers) => (await auth.api.getSession({ headers }))!.session.id

/** Pide el canal; sin personaje, sin sesión. */
async function ask(who?: Person | Headers, extra: LiveDeps = {}, signal?: AbortSignal) {
  const headers = who instanceof Headers ? who : who ? await headersOf(who) : undefined
  return handleLive(new Request(`${ORIGIN}/api/en-vivo`, { headers, signal }), {
    auth,
    db: db(),
    env: ENV,
    ...extra,
  })
}
/** Una pestaña a la vista: los anuncios de los que le avisaron, y si le cerraron la conexión. */
async function tab(who: Person | Headers, extra: LiveDeps = {}) {
  const response = await ask(who, extra)
  expect(response.status).toBe(200)
  const seen = { text: '', ended: false }
  const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader()
  void (async () => {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      seen.text += value
    }
    seen.ended = true
  })()
  await vi.waitFor(() => expect(seen.text).toContain('event: listo'))
  return {
    seen,
    told: () => [...seen.text.matchAll(/"topic":"tablero","id":"([^"]+)"/g)].map(([, id]) => id),
  }
}
/** Lo que ya salió llega en la siguiente vuelta: así también se ve que algo NO llegó. */
const settled = () => new Promise((done) => setTimeout(done, 20))

async function write(
  method: string,
  who: Person,
  run: (request: Request, id: string, deps: BoardDeps) => Promise<Response>,
  id: string,
  body?: unknown,
  extra?: Partial<BoardDeps>,
) {
  const headers = new Headers(await headersOf(who))
  headers.set('origin', ORIGIN)
  if (body !== undefined) headers.set('content-type', 'application/json')
  const request = new Request(`${ORIGIN}/api/tablero`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const response = await run(request, id, deps(extra))
  await settled()
  return response.status
}
const say = (who: Person, id: string, body = 'Voy.', extra?: Partial<BoardDeps>) =>
  write('POST', who, handleBoardMessage, id, { body, level: 200 }, extra)
const change = (who: Person, id: string, action: string, personId?: string) =>
  write('PATCH', who, handleBoardChange, id, { action, personId })
const mute = (who: Person, other: Person) => write('PUT', who, handleBoardMute, other.profile)

beforeAll(async () => {
  payload = await startPayload()
  auth = withSessions()
})
beforeEach(() => captureException.mockClear())
afterEach(() => {
  shutDown()
  reopen()
  expect(connectionCount()).toBe(0)
})
afterAll(async () => {
  await board.cleanup()
  await payload.destroy()
})

describe('quién se entera', () => {
  it('un mensaje: el autor y quien está en la conversación; ni quien lo escribe ni un tercero', async () => {
    const [kiwi, lin, nara, otro] = (await Promise.all(
      ['Kiwi', 'Lin', 'Nara', 'Otro'].map((name) => board.person(name)),
    )) as [Person, Person, Person, Person]
    const { id } = await board.post(kiwi)
    await board.message(id, nara, 'Yo también.')
    const tabs = {
      kiwi: await tab(kiwi),
      lin: await tab(lin),
      nara: await tab(nara),
      otro: await tab(otro),
    }
    expect(await say(lin, id)).toBe(201)
    expect(tabs.kiwi.told()).toEqual([id])
    expect(tabs.nara.told()).toEqual([id])
    expect(tabs.lin.told()).toEqual([])
    expect(tabs.otro.told()).toEqual([])
    // El aviso solo dice qué cambió: ni quién, ni qué escribió.
    expect(tabs.kiwi.seen.text).toBe(
      `event: listo\ndata: 1\n\nevent: cambio\ndata: {"topic":"tablero","id":"${id}"}\n\n`,
    )
  })

  it('el aviso sale con el mensaje ya guardado', async () => {
    const [kiwi, lin] = [await board.person('Kiwi'), await board.person('Lin')]
    const { id } = await board.post(kiwi)
    const response = await ask(kiwi)
    const reader = response.body!.getReader()
    await reader.read()
    const [, saved] = await Promise.all([
      say(lin, id, 'Ya está.'),
      // En cuanto llega el aviso, se lee por otra conexión de la base.
      reader
        .read()
        .then(() => db().select().from(memberPostMessage).where(eq(memberPostMessage.postId, id))),
    ])
    expect(saved.map(({ body }) => body)).toEqual(['Ya está.'])
  })

  it('sumar y quitar: a quien se suma o se quita y al resto del grupo', async () => {
    const [kiwi, lin, nara] = [
      await board.person('Kiwi'),
      await board.person('Lin'),
      await board.person('Nara'),
    ]
    const { id } = await board.post(kiwi)
    await board.message(id, lin, 'Voy.')
    await board.message(id, nara, 'Y yo.')
    const [author, joined, rest] = [await tab(kiwi), await tab(lin), await tab(nara)]
    expect(await change(kiwi, id, 'join', lin.profile)).toBe(200)
    expect(await change(kiwi, id, 'remove', lin.profile)).toBe(200)
    expect(await change(kiwi, id, 'full')).toBe(200)
    expect(joined.told()).toEqual([id, id, id])
    expect(rest.told()).toEqual([id, id, id])
    expect(author.told()).toEqual([])
  })

  it('borrar el anuncio: a quien estaba en la conversación', async () => {
    const [kiwi, lin] = [await board.person('Kiwi'), await board.person('Lin')]
    const { id } = await board.post(kiwi)
    await board.message(id, lin, 'Voy.')
    const guest = await tab(lin)
    // De otro no se puede borrar, y no avisa a nadie.
    expect(await write('DELETE', lin, handleBoardDelete, id)).toBe(404)
    expect(guest.told()).toEqual([])
    expect(await write('DELETE', kiwi, handleBoardDelete, id)).toBe(204)
    expect(guest.told()).toEqual([id])
  })

  it('lo que no salió no avisa', async () => {
    const [kiwi, lin] = [await board.person('Kiwi'), await board.person('Lin')]
    const { id } = await board.post(kiwi, { status: 'full' })
    const author = await tab(kiwi)
    expect(await say(lin, id)).toBe(409)
    expect(await say(lin, randomUUID())).toBe(404)
    expect(await change(lin, id, 'reopen')).toBe(404)
    expect(author.told()).toEqual([])
  })
})

describe('bloqueos', () => {
  it('entre dos personas con un bloqueo, ninguna provoca avisos a la otra; al resto, sí', async () => {
    const [kiwi, lin, nara] = [
      await board.person('Kiwi'),
      await board.person('Lin'),
      await board.person('Nara'),
    ]
    const { id } = await board.post(kiwi)
    await board.message(id, lin, 'Voy.')
    await board.message(id, nara, 'Y yo.')
    await db().insert(memberMute).values({ memberId: lin.id, mutedId: nara.id })
    const tabs = { kiwi: await tab(kiwi), lin: await tab(lin), nara: await tab(nara) }
    expect(await say(nara, id)).toBe(201)
    expect(tabs.lin.told()).toEqual([])
    expect(tabs.kiwi.told()).toEqual([id])
    expect(await say(lin, id)).toBe(201)
    expect(tabs.nara.told()).toEqual([])
    // Tampoco cuando el autor la suma: no la ve en el grupo.
    expect(await change(kiwi, id, 'join', nara.profile)).toBe(200)
    expect(tabs.lin.told()).toEqual([])
    expect(tabs.nara.told()).toEqual([id])
  })

  it('con el autor de por medio, el anuncio ya no existe para esa persona', async () => {
    const [kiwi, lin, nara] = [
      await board.person('Kiwi'),
      await board.person('Lin'),
      await board.person('Nara'),
    ]
    const { id } = await board.post(kiwi)
    await board.message(id, lin, 'Voy.')
    await db().insert(memberMute).values({ memberId: kiwi.id, mutedId: lin.id })
    const [author, muted] = [await tab(kiwi), await tab(lin)]
    expect(await say(nara, id)).toBe(201)
    expect(muted.told()).toEqual([])
    expect(await say(lin, id)).toBe(404)
    expect(author.told()).toEqual([id])
  })

  it('bloquear y reportar no avisan a nadie: lo delatarían', async () => {
    const [kiwi, lin] = [await board.person('Kiwi'), await board.person('Lin')]
    const { id } = await board.post(kiwi)
    await board.message(id, lin, 'Voy.')
    const [author, guest] = [await tab(kiwi), await tab(lin)]
    expect(await write('POST', lin, handleBoardReport, id, { reason: 'spam' })).toBe(204)
    expect(await mute(kiwi, lin)).toBe(204)
    expect([author.told(), guest.told()]).toEqual([[], []])
    expect([author.seen.ended, guest.seen.ended]).toEqual([false, false])
  })

  it.each([
    ['los comentarios', memberCommentBlock],
    ['la cuenta', memberBlock],
  ])('con su autor bloqueado por el panel en %s, un anuncio no avisa', async (_, table) => {
    const [kiwi, lin] = [await board.person('Kiwi'), await board.person('Lin')]
    const { id } = await board.post(kiwi)
    await board.message(id, lin, 'Voy.')
    const guest = await tab(lin)
    // Lo que hace el panel con un mensaje sí se le dice a quien lo escribió.
    await announce(db(), { postId: id, by: lin.id, moderated: true })
    await settled()
    expect(guest.told()).toEqual([id])
    await db().insert(table).values({ memberId: kiwi.id })
    await announce(db(), { postId: id, by: lin.id, moderated: true })
    await settled()
    expect(guest.told()).toEqual([id])
  })

  it('un anuncio oculto no avisa a nadie', async () => {
    const [kiwi, lin] = [await board.person('Kiwi'), await board.person('Lin')]
    const { id } = await board.post(kiwi)
    await board.message(id, lin, 'Voy.')
    const guest = await tab(lin)
    await db().update(memberPost).set({ hiddenBy: 'reports' }).where(eq(memberPost.id, id))
    expect(await change(kiwi, id, 'full')).toBe(404)
    expect(guest.told()).toEqual([])
  })
})

describe('un fallo al avisar', () => {
  it('no estropea la escritura, y sin nadie conectado no se pregunta nada', async () => {
    const [kiwi, lin] = [await board.person('Kiwi'), await board.person('Lin')]
    const { id } = await board.post(kiwi)
    const seen: string[] = []
    /** La base, que falla al buscar a quién avisar (la única consulta con el personaje «about»). */
    const failing = new Proxy(db(), {
      get(target, name, self) {
        if (name !== 'select') return Reflect.get(target, name, self) as unknown
        return (columns: Record<string, unknown>) => {
          const keys = Object.keys(columns ?? {})
          if (keys.length === 1 && keys[0] === 'id' && new Error().stack?.includes('announce')) {
            seen.push('avisar')
            throw new Error('sin base')
          }
          return target.select(columns as never)
        }
      },
    }) as Drizzle
    expect(await say(lin, id, 'Sin nadie.', { db: failing })).toBe(201)
    expect(seen).toEqual([])
    const author = await tab(kiwi)
    expect(await say(lin, id, 'Con Kiwi.', { db: failing })).toBe(201)
    expect(seen).toEqual(['avisar'])
    expect(author.told()).toEqual([])
    expect(captureException).toHaveBeenCalledTimes(1)
  })
})

describe('entrar', () => {
  it('manda un flujo que nadie guarda, comprime ni retiene', async () => {
    const kiwi = await board.person('Kiwi')
    const response = await ask(kiwi)
    expect(response.headers.get('content-type')).toBe('text/event-stream; charset=utf-8')
    expect(response.headers.get('cache-control')).toBe('private, no-store, no-transform')
    expect(response.headers.get('x-accel-buffering')).toBe('no')
  })

  it('sin tablero no existe, sin sesión no se entra y con el interruptor puesto es un 204', async () => {
    const kiwi = await board.person('Kiwi')
    expect((await ask(kiwi, { env: { ...ENV, BOARD_ENABLED: '' } })).status).toBe(404)
    expect((await ask(kiwi, { env: { ...ENV, MEMBERS_ENABLED: '' } })).status).toBe(404)
    expect((await ask()).status).toBe(401)
    const off = await ask(kiwi, { env: { ...ENV, LIVE_DISABLED: '1' } })
    expect([off.status, off.headers.get('cache-control')]).toEqual([204, 'private, no-store'])
    expect(connectionCount()).toBe(0)
  })

  it('con los intercambios de almas basta, aunque el tablero esté apagado', async () => {
    const kiwi = await board.person('Kiwi')
    const env = { ...ENV, BOARD_ENABLED: '', TRADES_ENABLED: '1' }
    expect((await ask(kiwi, { env })).status).toBe(200)
    expect((await ask(kiwi, { env: { ...env, LIVE_DISABLED: '1' } })).status).toBe(204)
    const me = await getAccount(await headersOf(kiwi), { auth, db: db(), env })
    expect(me).toMatchObject({ trades: { unread: 0, turns: 0, live: true } })
    expect(me).not.toHaveProperty('board')
  })

  it('/api/me dice si hay avisos en vivo', async () => {
    const kiwi = await board.person('Kiwi')
    const me = async (extra = {}) =>
      getAccount(await headersOf(kiwi), { auth, db: db(), env: { ...ENV, ...extra } })
    expect(await me()).toMatchObject({ board: { live: true } })
    const off = await me({ LIVE_DISABLED: '1' })
    expect(off).toMatchObject({ board: { unread: 0 } })
    expect(off).not.toHaveProperty('board.live')
  })

  it.each([
    ['en los comentarios', (id: string) => blockComments(db(), id, '1')],
    [
      'en el panel, con la cookie todavía buena',
      (id: string) => db().insert(memberBlock).values({ memberId: id }),
    ],
  ])('una cuenta bloqueada %s no tiene canal, y /api/me no se lo ofrece', async (_, block) => {
    const kiwi = await board.person('Kiwi')
    const headers = await newSession(kiwi)
    await block(kiwi.id)
    const response = await ask(headers)
    expect([response.status, connectionCount()]).toEqual([204, 0])
    const me = await getAccount(headers, { auth, db: db(), env: ENV })
    expect(me).toMatchObject({ signedIn: true, board: { unread: 0 } })
    expect(me).not.toHaveProperty('board.live')
    // A las demás cuentas no les cambia nada.
    const lin = await headersOf(await board.person('Lin'))
    expect((await ask(lin)).status).toBe(200)
    expect(await getAccount(lin, { auth, db: db(), env: ENV })).toMatchObject({
      board: { live: true },
    })
  })

  it('con una sesión ya cerrada no vale la copia de la cookie', async () => {
    const kiwi = await board.person('Kiwi')
    const headers = await newSession(kiwi)
    const id = await sessionOf(headers)
    const cached = {
      api: { getSession: async () => ({ session: { id }, user: { id: kiwi.id } }) },
    }
    await db().delete(memberSession).where(eq(memberSession.id, id))
    expect((await ask(headers, { auth: cached })).status).toBe(401)
    expect(connectionCount()).toBe(0)
  })

  it('con el servidor lleno, que pruebe luego, y se dice en Sentry una vez y no por cada intento', async () => {
    const kiwi = await board.person('Kiwi')
    for (let n = 0; n < MAX_TOTAL; n += 1) openStream({ memberId: `m${n}`, sessionId: `s${n}` })
    const response = await ask(kiwi)
    expect([response.status, response.headers.get('retry-after')]).toEqual([503, '60'])
    await ask(kiwi)
    expect(captureMessage).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining('lleno'),
      expect.objectContaining({ level: 'warning' }),
    )
  })

  it('si el navegador se va, no queda nada suyo', async () => {
    const kiwi = await board.person('Kiwi')
    const gone = new AbortController()
    await ask(kiwi, {}, gone.signal)
    expect(connectionCount()).toBe(1)
    gone.abort()
    expect(connectionCount()).toBe(0)
    await ask(kiwi, {}, AbortSignal.abort()).catch(() => null)
    expect(connectionCount()).toBe(0)
  })
})

describe('se corta', () => {
  it('al salir, en ese aparato y no en los demás', async () => {
    const kiwi = await board.person('Kiwi', { premium: true })
    const [here, there] = [await newSession(kiwi), await newSession(kiwi)]
    const [out, stays] = [await tab(here), await tab(there)]
    const headers = new Headers(here)
    headers.set('origin', ORIGIN)
    headers.set('content-type', 'application/json')
    const response = await auth.handler(
      new Request(`${ORIGIN}/api/auth/sign-out`, { method: 'POST', headers, body: '{}' }),
    )
    expect(response.status).toBe(200)
    await settled()
    expect(out.seen.ended).toBe(true)
    expect(out.seen.text).toContain('event: fin')
    expect(stays.seen.ended).toBe(false)
  })

  it('al cambiar la contraseña, y quien la cambió vuelve a entrar con su sesión nueva', async () => {
    const kiwi = await board.person('Kiwi', { premium: true })
    // La contraseña nueva se busca entre las filtradas: sin salir a la red.
    const network = fakeNetwork()
    const [old, fresh] = ['la-de-antes-1234', 'la-de-ahora-1234']
    await db()
      .insert(memberAccount)
      .values({
        id: randomUUID(),
        userId: kiwi.id,
        providerId: 'credential',
        accountId: kiwi.id,
        password: await hashPassword(old),
      })
    const [here, there] = [await newSession(kiwi), await newSession(kiwi)]
    const tabs = [await tab(here), await tab(there)]
    const headers = new Headers(here)
    headers.set('origin', ORIGIN)
    headers.set('content-type', 'application/json')
    const response = await auth.handler(
      new Request(`${ORIGIN}/api/auth/change-password`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          currentPassword: old,
          newPassword: fresh,
          revokeOtherSessions: true,
        }),
      }),
    )
    network.restore()
    expect(response.status).toBe(200)
    await settled()
    for (const { seen } of tabs) {
      expect(seen.ended).toBe(true)
      expect(seen.text).toContain('event: fin\ndata: "sesion"')
    }
    const cookie = response.headers.getSetCookie().map((one) => one.split(';')[0])
    await tab(new Headers({ cookie: cookie.join('; ') }))
  })

  it('al cerrar los demás dispositivos', async () => {
    const kiwi = await board.person('Kiwi', { premium: true })
    const [here, there] = [await newSession(kiwi), await newSession(kiwi)]
    const [stays, out] = [await tab(here), await tab(there)]
    await auth.api.revokeOtherSessions({ headers: here })
    await settled()
    expect([stays.seen.ended, out.seen.ended]).toEqual([false, true])
  })

  it('al pasar del límite de dispositivos de una cuenta gratis', async () => {
    const kiwi = await board.person('Kiwi', { premium: true })
    const [old, fresh] = [await newSession(kiwi), await newSession(kiwi)]
    const [out, stays] = [await tab(old), await tab(fresh)]
    // Se le acaba el Premium: solo le queda la última.
    await payload.db.drizzle.execute(
      `delete from member_entitlement where member_id = '${kiwi.id}'`,
    )
    const currentId = await sessionOf(fresh)
    await trimFreeSessions(db(), { memberId: kiwi.id, currentId, limit: 1, now: new Date() })
    await settled()
    expect([out.seen.ended, stays.seen.ended]).toEqual([true, false])
  })

  it.each([
    [
      'borrar la cuenta',
      401,
      (who: Person) =>
        deleteAccountData(db(), { memberId: who.id, email: who.email, rateKeys: [] }),
    ],
    [
      'bloquearla en el panel',
      401,
      (who: Person) => blockMember(db(), { id: 1, role: 'admin' } as never, { memberId: who.id }),
    ],
    ['bloquearla en los comentarios', 204, (who: Person) => blockComments(db(), who.id, '1')],
  ])('al %s, y a nadie más', async (_, status, end) => {
    const [kiwi, lin] = [await board.person('Kiwi'), await board.person('Lin')]
    const [out, stays] = [await tab(kiwi), await tab(lin)]
    await end(kiwi)
    await settled()
    expect(out.seen.text).toContain('event: fin')
    expect([out.seen.ended, stays.seen.ended]).toEqual([true, false])
    // Sin cuenta o sin sesión, un 401; con la sesión viva y bloqueada, un 204.
    expect((await ask(kiwi)).status).toBe(status)
  })
})

describe('GET /api/tablero/novedades', () => {
  it('dice cuánto falta por leer y lo último, solo a quien está dentro', async () => {
    const [kiwi, lin] = [await board.person('Kiwi'), await board.person('Lin')]
    const { id } = await board.post(kiwi)
    const news = async (who?: Person) => {
      const headers = who ? await headersOf(who) : undefined
      return handleBoardNews(new Request(`${ORIGIN}/api/tablero/novedades`, { headers }), deps())
    }
    expect((await news()).status).toBe(401)
    expect(await (await news(kiwi)).json()).toEqual({ unread: 0 })
    await say(lin, id, 'Voy.')
    const response = await news(kiwi)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(await response.json()).toMatchObject({
      unread: 1,
      latest: { post: id, name: 'Lin', body: 'Voy.' },
    })
    expect(await (await news(lin)).json()).toEqual({ unread: 0 })
    await db()
      .delete(memberPostMessage)
      .where(and(eq(memberPostMessage.postId, id), eq(memberPostMessage.memberId, lin.id)))
  })
})
