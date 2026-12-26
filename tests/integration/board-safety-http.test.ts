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
  handleBoardMine,
  handleBoardMute,
  handleBoardMutes,
  handleBoardPost,
  handleBoardReport,
  handleBoardUnmute,
  type BoardDeps,
} from '@/lib/board/http'
import { boardForExport } from '@/lib/board/account'
import { CLOSED_THREAD_MS, POST_TTL_MS } from '@/lib/board/rules'
import { mutePerson } from '@/lib/board/safety'
import { boardNews } from '@/lib/board/store'
import { changePost } from '@/lib/board/write'
import { REPORT_LIMIT } from '@/lib/comments/rules'
import { blockMember, unblockMember } from '@/lib/comments/store'
import { deleteAccountData } from '@/lib/members/account-data'
import { createMemberAuth } from '@/lib/members/auth'
import {
  blockMember as blockAccount,
  unblockMember as unblockAccount,
} from '@/lib/members/device-report'
import {
  member,
  memberBlock,
  memberCommentBlock,
  memberMute,
  memberPost,
  memberPostMessage,
  memberPostPerson,
  memberPostReport,
  memberProfile,
} from '@/lib/members/schema'

import { boardFixtures, type Person } from './fixtures/board'
import { startPayload } from './payload'

// Reportes y bloqueos del tablero (C1) por HTTP, con sesiones reales.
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
const deps = (extra: Partial<BoardDeps> = {}): BoardDeps => ({
  auth,
  db: db(),
  env: ENV,
  places: async () => ({ targets: {}, checklists: {}, steps: {}, guides: {} }),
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
  who?: Person,
  body?: unknown,
  origin: string | null = ORIGIN,
) {
  const headers = new Headers(who && (await headersOf(who)))
  if (origin) headers.set('origin', origin)
  if (body !== undefined) headers.set('content-type', 'application/json')
  return new Request(`${ORIGIN}/api/tablero`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}
type Answer = {
  status: number
  error?: string
  posts?: { id: string; reported: boolean }[]
  post?: { reported: boolean; missing: number; joined: { name: string }[] }
  conversation?: null | {
    messages: { id: string; body: string; reported: boolean }[]
    joined: { person: { name: string } }[]
    removed: boolean
  }
  people?: { id: string; person: { id: string; name: string } | null; at: string }[]
}
async function answerOf(response: Response): Promise<Answer> {
  const text = await response.text()
  expect(response.headers.get('cache-control')).toBe('private, no-store')
  return { ...(text ? JSON.parse(text) : {}), status: response.status }
}
const report = async (who: Person, postId: string, body: object = {}) =>
  answerOf(
    await handleBoardReport(
      await request('POST', who, { reason: 'offensive', ...body }),
      postId,
      deps(),
    ),
  )
const mute = async (who: Person, personId: string) =>
  answerOf(await handleBoardMute(await request('PUT', who), personId, deps()))
const unmute = async (who: Person, personId: string) =>
  answerOf(await handleBoardUnmute(await request('DELETE', who), personId, deps()))
const mutes = async (who: Person) =>
  (await answerOf(await handleBoardMutes(await request('GET', who), deps()))).people
const read = async (who: Person, id: string) =>
  answerOf(await handleBoardPost(await request('GET', who), id, deps()))
const listed = async (who: Person) =>
  (await answerOf(await handleBoardList(await request('GET', who), deps()))).posts!.map(
    (post) => post.id,
  )
const mine = async (who: Person) =>
  (await answerOf(await handleBoardMine(await request('GET', who), deps()))).posts!.map(
    (post) => post.id,
  )
const say = async (who: Person, id: string) =>
  answerOf(
    await handleBoardMessage(await request('POST', who, { body: 'Hola', level: 1 }), id, deps()),
  )
const change = async (who: Person, id: string, action: 'join' | 'remove', person: Person) =>
  answerOf(
    await handleBoardChange(
      await request('PATCH', who, { action, personId: person.profile }),
      id,
      deps(),
    ),
  )
const join = (who: Person, id: string, person: Person) => change(who, id, 'join', person)

/** Cuántas consultas esperan a un cerrojo. */
const waiting = async () => {
  const { rows } = await db().execute(
    sql`select count(*)::int as n from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`,
  )
  return (rows[0] as { n: number }).n
}

const hiddenBy = async (postId: string) =>
  (await db().select().from(memberPost).where(eq(memberPost.id, postId)))[0]?.hiddenBy
const messageHiddenBy = async (id: string) =>
  (await db().select().from(memberPostMessage).where(eq(memberPostMessage.id, id)))[0]?.hiddenBy
const reportsOf = (postId: string) =>
  db().select().from(memberPostReport).where(eq(memberPostReport.postId, postId))
const joinedIn = async (postId: string) =>
  (await db().select().from(memberPostPerson).where(eq(memberPostPerson.postId, postId)))
    .filter((person) => person.joinedAt)
    .map((person) => person.memberId)
/** Alguien con una cuenta de hace días: sus reportes cuentan. */
async function veteran(name: string) {
  const person = await board.person(name)
  await db()
    .update(member)
    .set({ createdAt: new Date(Date.now() - 30 * DAY) })
    .where(eq(member.id, person.id))
  return person
}
const veterans = () => Promise.all(['Uno', 'Dos', 'Tres'].map(veteran))

beforeAll(async () => {
  payload = await startPayload()
  auth = withSessions()
})
beforeEach(async () => {
  captureException.mockReset()
  await board.cleanup()
})
afterAll(async () => {
  await board.cleanup()
  await payload?.destroy()
})

describe('lo común', () => {
  const all = (who?: Person, origin?: string | null) =>
    [
      ['POST', (r: Request, d: BoardDeps) => handleBoardReport(r, randomUUID(), d)],
      ['PUT', (r: Request, d: BoardDeps) => handleBoardMute(r, randomUUID(), d)],
      ['DELETE', (r: Request, d: BoardDeps) => handleBoardUnmute(r, randomUUID(), d)],
      ['GET', (r: Request, d: BoardDeps) => handleBoardMutes(r, d)],
    ].map(
      ([method, run]) =>
        async (extra?: Partial<BoardDeps>) =>
          answerOf(
            await (run as (r: Request, d: BoardDeps) => Promise<Response>)(
              await request(
                method as string,
                who,
                method === 'POST' ? { reason: 'spam' } : undefined,
                origin,
              ),
              deps(extra),
            ),
          ),
    )

  it('apagado, 404; desde otro sitio, 403; sin cuenta, 401', async () => {
    const someone = await board.person('Lin')
    for (const run of all(someone)) {
      expect((await run({ env: { ...ENV, BOARD_ENABLED: '' } })).status).toBe(404)
    }
    for (const run of all(someone, 'https://otro.test').slice(0, 3)) {
      expect((await run()).status).toBe(403)
    }
    for (const run of all()) expect((await run()).status).toBe(401)
  })
})

describe('reportar', () => {
  it('un anuncio: queda guardado una vez por persona y solo lo sabe quien reportó', async () => {
    const [lin, kiwi, nox] = await Promise.all([
      board.person('Lin'),
      board.person('Kiwi'),
      board.person('Nox'),
    ])
    const post = await board.post(lin)
    expect((await report(kiwi, post.id, { reason: 'spam' })).status).toBe(204)
    expect((await report(kiwi, post.id)).status).toBe(204)
    expect(await reportsOf(post.id)).toMatchObject([
      { reporterId: kiwi.id, messageId: null, reason: 'spam' },
    ])
    expect((await read(kiwi, post.id)).post?.reported).toBe(true)
    expect((await read(nox, post.id)).post?.reported).toBe(false)
    expect((await read(lin, post.id)).post?.reported).toBe(false)
  })

  it('un mensaje: solo alguien de esa conversación', async () => {
    const [lin, kiwi, nox] = await Promise.all([
      board.person('Lin'),
      board.person('Kiwi'),
      board.person('Nox'),
    ])
    const post = await board.post(lin)
    const other = await board.post(nox)
    const message = await board.message(post.id, kiwi, 'Feo')
    const messageId = message.id
    expect((await report(nox, post.id, { messageId })).status).toBe(404)
    // El mensaje de otra conversación no se alcanza por la propia.
    expect((await report(nox, other.id, { messageId })).status).toBe(404)
    expect(await reportsOf(post.id)).toEqual([])
    expect((await report(lin, post.id, { messageId })).status).toBe(204)
    expect(await reportsOf(post.id)).toMatchObject([{ reporterId: lin.id, messageId }])
    expect((await read(lin, post.id)).conversation?.messages).toMatchObject([{ reported: true }])
    expect((await read(lin, post.id)).post?.reported).toBe(false)
  })

  it('lo propio no se reporta, y un motivo o un id sin sentido no pasan', async () => {
    const [lin, kiwi] = await Promise.all([board.person('Lin'), board.person('Kiwi')])
    const post = await board.post(lin)
    const message = await board.message(post.id, kiwi, 'Mío')
    expect(await report(lin, post.id)).toMatchObject({ status: 403, error: 'own' })
    expect(await report(kiwi, post.id, { messageId: message.id })).toMatchObject({ status: 403 })
    for (const body of [{ reason: 'porque sí' }, { reason: null }, { messageId: 7 }, { otra: 1 }]) {
      expect((await report(kiwi, post.id, body)).status).toBe(400)
    }
    for (const id of ['nada', randomUUID()]) {
      expect((await report(kiwi, id)).status).toBe(404)
      expect((await report(kiwi, post.id, { messageId: id })).status).toBe(404)
    }
    expect(await reportsOf(post.id)).toEqual([])
  })

  it('caducado, solo lo reporta su gente; a los 7 días, nadie', async () => {
    const [lin, kiwi, nox] = await Promise.all([
      board.person('Lin'),
      board.person('Kiwi'),
      board.person('Nox'),
    ])
    const closed = await board.post(lin, { createdAt: new Date(Date.now() - POST_TTL_MS - DAY) })
    const gone = await board.post(lin, {
      createdAt: new Date(Date.now() - POST_TTL_MS - CLOSED_THREAD_MS - DAY),
      hiddenBy: null,
    })
    await board.message(closed.id, kiwi, 'Voy')
    expect((await report(nox, closed.id)).status).toBe(404)
    expect((await report(kiwi, closed.id)).status).toBe(204)
    expect((await report(kiwi, gone.id)).status).toBe(404)
  })

  it('con el tercero que cuenta, el anuncio deja de verse, también a la vez', async () => {
    const lin = await board.person('Lin')
    const post = await board.post(lin)
    const [fresh, people] = [await board.person('Nueva'), await veterans()]
    await report(fresh, post.id)
    await report(people[0]!, post.id)
    expect(await hiddenBy(post.id)).toBeNull()
    const last = await Promise.all(people.slice(1).map((who) => report(who, post.id)))
    expect(last.map(({ status }) => status)).toEqual([204, 204])
    expect(await hiddenBy(post.id)).toBe('reports')
    expect(await listed(fresh)).not.toContain(post.id)
    expect((await read(lin, post.id)).status).toBe(404)
    // Ya nadie lo ve: tampoco se reporta.
    expect((await report(await veteran('Otra'), post.id)).status).toBe(404)
  })

  it('con el tercero, un mensaje desaparece y la conversación sigue', async () => {
    const [lin, kiwi] = await Promise.all([veteran('Lin'), board.person('Kiwi')])
    const people = await veterans()
    const post = await board.post(lin)
    const message = await board.message(post.id, kiwi, 'Feo')
    for (const who of people) await board.message(post.id, who, `Soy ${who.name}`)
    for (const who of people) {
      expect((await report(who, post.id, { messageId: message.id })).status).toBe(204)
    }
    expect(await messageHiddenBy(message.id)).toBe('reports')
    expect(await hiddenBy(post.id)).toBeNull()
    expect((await read(lin, post.id)).conversation?.messages.map(({ body }) => body)).toEqual([
      'Soy Uno',
      'Soy Dos',
      'Soy Tres',
    ])
    expect((await report(lin, post.id, { messageId: message.id })).status).toBe(404)
  })

  it('los de una cuenta que el panel bloqueó en los comentarios se guardan, pero no suman', async () => {
    const people = await veterans()
    const post = await board.post(await board.person('Lin'))
    await blockMember(db(), people[0]!.id, 'panel-1')
    for (const who of people) expect((await report(who, post.id)).status).toBe(204)
    expect(await reportsOf(post.id)).toHaveLength(3)
    expect(await hiddenBy(post.id)).toBeNull()

    await report(await veteran('Cuatro'), post.id)
    expect(await hiddenBy(post.id)).toBe('reports')
  })

  it('los que el panel ya descartó no suman', async () => {
    const people = await veterans()
    const post = await board.post(await board.person('Lin'))
    await report(people[0]!, post.id)
    await report(people[1]!, post.id)
    await db()
      .update(memberPost)
      .set({ reportsClearedAt: new Date() })
      .where(eq(memberPost.id, post.id))
    await report(people[2]!, post.id)
    expect(await hiddenBy(post.id)).toBeNull()
  })

  it('un reporte y el borrado de su autor a la vez: nunca se pierde un reporte aceptado', async () => {
    for (let round = 0; round < 5; round++) {
      const [lin, kiwi] = await Promise.all([board.person('Lin'), board.person('Kiwi')])
      const post = await board.post(lin)
      const [reported, removed] = await Promise.all([
        report(kiwi, post.id),
        handleBoardDelete(await request('DELETE', lin), post.id, deps()),
      ])
      expect(removed.status).toBe(204)
      expect([204, 404]).toContain(reported.status)
      expect(await hiddenBy(post.id)).toBe(reported.status === 204 ? 'author' : undefined)
    }
    expect(captureException).not.toHaveBeenCalled()
  })

  it('un mensaje cuyo autor está borrando su cuenta: ya no existe, sin errores', async () => {
    const [lin, kiwi] = await Promise.all([board.person('Lin'), board.person('Kiwi')])
    const post = await board.post(lin)
    const { id: messageId } = await board.message(post.id, kiwi, 'Feo')
    let late: Promise<Answer>
    await db().transaction(async (tx) => {
      await tx.delete(member).where(eq(member.id, kiwi.id))
      late = report(lin, post.id, { messageId })
      await vi.waitFor(async () => expect(await waiting()).toBe(1))
    })
    expect((await late!).status).toBe(404)
    expect(captureException).not.toHaveBeenCalled()
  })

  it('tiene su límite', async () => {
    const [lin, kiwi] = await Promise.all([board.person('Lin'), board.person('Kiwi')])
    const post = await board.post(lin)
    for (let n = 0; n < REPORT_LIMIT.max; n++) await report(kiwi, post.id)
    const response = await handleBoardReport(
      await request('POST', kiwi, { reason: 'spam' }),
      post.id,
      deps(),
    )
    expect(response.status).toBe(429)
    expect(response.headers.get('retry-after')).toBe(String(REPORT_LIMIT.windowMs / 1000))
  })
})

describe('bloquear a alguien', () => {
  it('ninguno ve nada del otro, y desbloquear lo devuelve', async () => {
    const [lin, kiwi, nox] = await Promise.all([
      board.person('Lin'),
      board.person('Kiwi'),
      board.person('Nox'),
    ])
    const fromLin = await board.post(lin)
    const fromKiwi = await board.post(kiwi)
    const shared = await board.post(nox)
    await board.message(fromLin.id, kiwi, 'Voy')
    await board.message(shared.id, lin, 'Soy Lin')
    await board.message(shared.id, kiwi, 'Soy Kiwi')

    expect((await mute(lin, kiwi.profile)).status).toBe(204)
    expect((await read(kiwi, fromLin.id)).status).toBe(404)
    expect((await read(lin, fromKiwi.id)).status).toBe(404)
    expect((await say(kiwi, fromLin.id)).status).toBe(404)
    expect((await say(lin, fromKiwi.id)).status).toBe(404)
    // Bloquear a alguien no lo libra a uno de su reporte: lo que ya vio, lo puede reportar.
    expect((await report(kiwi, fromLin.id)).status).toBe(204)
    expect(await mine(kiwi)).not.toContain(fromLin.id)
    const bodies = async (who: Person) =>
      (await read(who, shared.id)).conversation?.messages.map(({ body }) => body)
    expect(await bodies(lin)).toEqual(['Soy Lin'])
    expect(await bodies(kiwi)).toEqual(['Soy Kiwi'])
    expect(await bodies(nox)).toEqual(['Soy Lin', 'Soy Kiwi'])

    expect((await unmute(lin, kiwi.profile)).status).toBe(204)
    expect((await read(kiwi, fromLin.id)).status).toBe(200)
    expect(await bodies(lin)).toEqual(['Soy Lin', 'Soy Kiwi'])
  })

  it('la lista solo la ve quien bloqueó, con el personaje que vio', async () => {
    const [lin, kiwi, nox] = await Promise.all([
      board.person('Lin'),
      board.person('Kiwi'),
      board.person('Nox'),
    ])
    const [alt] = await db()
      .insert(memberProfile)
      .values({ memberId: kiwi.id, name: 'Otro de Kiwi', breedId: 2, gender: 'm' })
      .returning()
    await mute(lin, nox.profile)
    await mute(lin, kiwi.profile)
    // Bloquearla otra vez por otro personaje no dice que es la misma persona.
    expect((await mute(lin, alt!.id)).status).toBe(204)
    expect((await mutes(lin))!.map(({ person }) => person)).toMatchObject([
      { id: kiwi.profile, name: 'Kiwi' },
      { id: nox.profile, name: 'Nox' },
    ])
    expect(await mutes(kiwi)).toEqual([])
    // Solo la deshace quien la puso.
    expect((await unmute(kiwi, lin.profile)).status).toBe(204)
    expect(await mutes(lin)).toHaveLength(2)
  })

  it('una respuesta que esperaba mientras la bloqueaban no entra', async () => {
    const [lin, kiwi] = await Promise.all([board.person('Lin'), board.person('Kiwi')])
    const post = await board.post(lin)
    let late: Promise<Answer>
    await db().transaction(async (tx) => {
      await tx.select().from(memberPost).where(eq(memberPost.id, post.id)).for('update')
      await tx
        .insert(memberMute)
        .values({ memberId: lin.id, mutedId: kiwi.id, profileId: kiwi.profile })
      late = say(kiwi, post.id)
      await vi.waitFor(async () => expect(await waiting()).toBe(1))
    })
    expect((await late!).status).toBe(404)
    expect(
      await db().select().from(memberPostPerson).where(eq(memberPostPerson.memberId, kiwi.id)),
    ).toEqual([])
  })

  it('un bloqueo que se quedó sin personaje se rehace con otro', async () => {
    const [lin, kiwi] = await Promise.all([board.person('Lin'), board.person('Kiwi')])
    await db().insert(memberMute).values({ memberId: lin.id, mutedId: kiwi.id, profileId: null })
    expect((await mute(lin, kiwi.profile)).status).toBe(204)
    expect(await mutes(lin)).toMatchObject([{ person: { name: 'Kiwi' } }])
    await unmute(lin, kiwi.profile)
    expect(await db().select().from(memberMute).where(eq(memberMute.memberId, lin.id))).toEqual([])
  })

  it('si borra el personaje por el que se bloqueó, sigue en la lista sin nombre y se puede quitar', async () => {
    const [lin, kiwi, nox] = await Promise.all([
      board.person('Lin'),
      board.person('Kiwi'),
      board.person('Nox'),
    ])
    await db()
      .insert(memberProfile)
      .values({ memberId: kiwi.id, name: 'Otro de Kiwi', breedId: 2, gender: 'm' })
    await mute(lin, kiwi.profile)
    await mute(lin, nox.profile)
    await mute(nox, kiwi.profile)
    const [, before] = (await mutes(lin))!
    await db().delete(memberProfile).where(eq(memberProfile.id, kiwi.profile))

    const list = (await mutes(lin))!
    expect(list.map(({ person }) => person?.name ?? null)).toEqual(['Nox', null])
    // El mismo de antes: una página ya abierta lo quita igual.
    expect(list[1]).toEqual({ ...before, person: null })
    // Ni la cuenta ni otro personaje suyo, ni algo que diga que es la misma persona que bloqueó Nox.
    expect(JSON.stringify(list)).not.toContain(kiwi.id)
    expect(JSON.stringify(list)).not.toContain('Otro de Kiwi')
    const [other] = (await mutes(nox))!
    expect(other!.id).not.toBe(list[1]!.id)

    // Solo lo quita quien lo puso, y solo ese.
    expect((await unmute(kiwi, list[1]!.id)).status).toBe(204)
    expect((await unmute(nox, list[1]!.id)).status).toBe(204)
    expect(await mutes(lin)).toHaveLength(2)
    expect((await unmute(lin, list[1]!.id)).status).toBe(204)
    expect(await mutes(lin)).toEqual([list[0]])
    expect(await mutes(nox)).toEqual([other])
    // Con el personaje vivo, también vale.
    await unmute(lin, list[0]!.id)
    expect(await mutes(lin)).toEqual([])
  })

  it('a uno mismo no, y a un id inventado tampoco', async () => {
    const lin = await board.person('Lin')
    expect(await mute(lin, lin.profile)).toMatchObject({ status: 403, error: 'own' })
    for (const id of ['nada', randomUUID()]) expect((await mute(lin, id)).status).toBe(404)
    for (const id of ['nada', randomUUID()]) expect((await unmute(lin, id)).status).toBe(204)
    expect(await mutes(lin)).toEqual([])
  })

  it('quien iba en el grupo del otro deja su plaza; en los de terceros, no', async () => {
    const [lin, kiwi, nox] = await Promise.all([
      board.person('Lin'),
      board.person('Kiwi'),
      board.person('Nox'),
    ])
    const [fromLin, fromKiwi, fromNox] = await Promise.all([
      board.post(lin, { needed: 2 }),
      board.post(kiwi),
      board.post(nox),
    ])
    for (const [post, author, who] of [
      [fromLin, lin, kiwi],
      [fromLin, lin, nox],
      [fromKiwi, kiwi, lin],
      [fromNox, nox, lin],
      [fromNox, nox, kiwi],
    ] as const) {
      await board.message(post.id, who, 'Voy')
      expect((await join(author, post.id, who)).status).toBe(200)
    }
    await mute(lin, kiwi.profile)
    expect(await joinedIn(fromLin.id)).toEqual([nox.id])
    expect((await read(lin, fromLin.id)).post).toMatchObject({ missing: 1 })
    expect(await joinedIn(fromKiwi.id)).toEqual([])
    expect((await joinedIn(fromNox.id)).sort()).toEqual([lin.id, kiwi.id].sort())
  })

  it('bloquear a quien se volvió a sumar no es quitarlo; a quien ya se quitó, sigue fuera', async () => {
    const lin = await board.person('Lin')
    for (const [name, steps, removed, status] of [
      ['Kiwi', ['join', 'remove', 'join'], false, 201],
      ['Nox', ['join', 'remove'], true, 409],
    ] as const) {
      const who = await board.person(name)
      const post = await board.post(lin, { needed: 1, targetRef: name === 'Nox' ? '105' : '104' })
      await board.message(post.id, who, 'Voy')
      for (const step of steps) await change(lin, post.id, step, who)
      await mute(lin, who.profile)
      await unmute(lin, who.profile)
      expect((await read(who, post.id)).conversation).toMatchObject({ removed })
      expect((await say(who, post.id)).status).toBe(status)
    }
  })

  it('mientras el autor lo está sumando: no se queda en el grupo', async () => {
    for (let round = 0; round < 8; round++) {
      const [lin, kiwi] = await Promise.all([board.person('Lin'), board.person('Kiwi')])
      const post = await board.post(lin)
      await board.message(post.id, kiwi, 'Voy')
      await Promise.all([
        changePost(db(), lin.id, post.id, { action: 'join', personId: kiwi.profile }, Date.now),
        mutePerson(db(), kiwi.id, lin.profile, Date.now()),
      ])
      expect(await joinedIn(post.id)).toEqual([])
    }
  })

  it('los dos a la vez, o a una cuenta que se borra: sin errores ni restos', async () => {
    for (let round = 0; round < 5; round++) {
      const [lin, kiwi] = await Promise.all([board.person('Lin'), board.person('Kiwi')])
      await Promise.all([board.post(lin), board.post(kiwi), board.post(lin)])
      const both = await Promise.all([mute(lin, kiwi.profile), mute(kiwi, lin.profile)])
      expect(both.map(({ status }) => status)).toEqual([204, 204])
      await Promise.all([unmute(lin, kiwi.profile), unmute(kiwi, lin.profile)])
      const [muted] = await Promise.all([
        mute(lin, kiwi.profile),
        deleteAccountData(db(), { memberId: kiwi.id, email: kiwi.email, rateKeys: [] }),
      ])
      expect([204, 404]).toContain(muted.status)
      expect(
        await db()
          .select()
          .from(memberMute)
          .where(and(eq(memberMute.memberId, lin.id), eq(memberMute.mutedId, kiwi.id))),
      ).toEqual([])
    }
    expect(captureException).not.toHaveBeenCalled()
  })
})

const ADMIN = { id: 1, role: 'admin' } as never
describe.each([
  {
    which: 'los comentarios',
    table: memberCommentBlock,
    block: (id: string) => blockMember(db(), id, 'prueba'),
    unblock: (id: string) => unblockMember(db(), id),
  },
  {
    which: 'la cuenta',
    table: memberBlock,
    block: (id: string) => blockAccount(db(), ADMIN, { memberId: id }),
    unblock: (id: string) => unblockAccount(db(), ADMIN, { memberId: id }),
  },
])('bloqueado por el panel, $which', ({ table, block, unblock }) => {
  it('nada suyo se ve mientras dure, y vuelve al desbloquearlo menos lo ya oculto', async () => {
    const [lin, kiwi] = await Promise.all([board.person('Lin'), board.person('Kiwi')])
    const fromKiwi = await board.post(kiwi)
    const hidden = await board.post(kiwi, { hiddenBy: 'moderator' })
    const fromLin = await board.post(lin)
    // Con su hora: en el mismo milisegundo que su propio anuncio no cuenta como sin leer.
    await board.message(fromLin.id, kiwi, 'Voy', { createdAt: new Date(Date.now() + 1000) })
    await board.message(fromKiwi.id, lin, 'Hola')
    expect(await boardNews(db(), lin.id, Date.now())).toMatchObject({ unread: 1 })

    await block(kiwi.id)
    expect(await listed(lin)).not.toContain(fromKiwi.id)
    expect(await mine(lin)).not.toContain(fromKiwi.id)
    expect((await read(lin, fromKiwi.id)).status).toBe(404)
    expect((await say(lin, fromKiwi.id)).status).toBe(404)
    expect((await report(lin, fromKiwi.id)).status).toBe(404)
    expect((await read(lin, fromLin.id)).conversation?.messages).toEqual([])
    expect(await boardNews(db(), lin.id, Date.now())).toMatchObject({ unread: 0 })
    const exported = await boardForExport(db(), kiwi.id)
    expect([...exported.posts, ...exported.messages].map((one) => one.hidden)).toEqual([
      true,
      true,
      true,
    ])

    await unblock(kiwi.id)
    expect(await listed(lin)).toContain(fromKiwi.id)
    expect(await listed(lin)).not.toContain(hidden.id)
    expect((await read(lin, fromLin.id)).conversation?.messages).toHaveLength(1)
  })
  it('en un grupo ocupa su plaza sin nombre, y no se le suma a otro', async () => {
    const [lin, kiwi, nox, eka] = await Promise.all([
      board.person('Lin'),
      board.person('Kiwi'),
      board.person('Nox'),
      board.person('Eka'),
    ])
    const post = await board.post(lin)
    await board.message(post.id, kiwi, 'Voy')
    await board.message(post.id, nox, 'Y yo')
    await join(lin, post.id, kiwi)
    await block(kiwi.id)
    await block(nox.id)
    expect((await join(lin, post.id, nox)).status).toBe(404)
    for (const who of [lin, eka]) {
      expect((await read(who, post.id)).post).toMatchObject({ missing: 2, joined: [] })
    }
    expect((await read(lin, post.id)).conversation?.joined).toEqual([])
    await unblock(kiwi.id)
    expect((await read(eka, post.id)).post?.joined).toMatchObject([{ name: 'Kiwi' }])
  })

  it('aún puede reportar y bloquear, como en los comentarios', async () => {
    const [lin, kiwi] = await Promise.all([board.person('Lin'), board.person('Kiwi')])
    const post = await board.post(lin)
    // Solo el bloqueo: la cookie de su sesión cerrada aún vale unos minutos.
    await headersOf(kiwi)
    await db().insert(table).values({ memberId: kiwi.id })
    expect((await report(kiwi, post.id)).status).toBe(204)
    expect((await mute(kiwi, lin.profile)).status).toBe(204)
    expect(await mutes(kiwi)).toHaveLength(1)
  })

  it('lo que escribe quien no se ve no sube una conversación en «los míos»', async () => {
    const [lin, kiwi, nox] = await Promise.all([
      board.person('Lin'),
      board.person('Kiwi'),
      board.person('Nox'),
    ])
    const at = (minutes: number) => ({ createdAt: new Date(Date.now() - minutes * 60_000) })
    const [older, newer] = [await board.post(lin, at(9)), await board.post(lin, at(8))]
    await board.message(older.id, kiwi, 'Yo', at(2))
    await board.message(older.id, nox, 'Y yo', at(1))
    expect(await mine(lin)).toEqual([older.id, newer.id])
    await block(kiwi.id)
    await mute(lin, nox.profile)
    expect(await mine(lin)).toEqual([newer.id, older.id])
  })
})
