import { randomUUID } from 'node:crypto'

import { and, eq } from '@payloadcms/db-postgres/drizzle'
import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  handleBoardList,
  handleBoardMine,
  handleBoardPost,
  handleBoardSummary,
  handleBoardTargets,
  type BoardDeps,
} from '@/lib/board/http'
import type { BoardPlaces } from '@/lib/board/places'
import { JOIN_TEXT } from '@/lib/board/limits'
import { CLOSED_THREAD_MS } from '@/lib/board/rules'
import { getAccount } from '@/lib/members/account'
import { deleteAccountData } from '@/lib/members/account-data'
import { createMemberAuth } from '@/lib/members/auth'
import {
  memberMute,
  memberPost,
  memberPostMessage,
  memberPostPerson,
  memberPostReport,
} from '@/lib/members/schema'

import { boardFixtures, type Person } from './fixtures/board'
import { startPayload } from './payload'

// Las lecturas del tablero (C1) por HTTP, con sesiones reales y como las pediría alguien que quiere
// ver lo que no le toca. Los sitios se fingen: son de Payload y tienen su propia prueba.
const ORIGIN = 'http://localhost:3000'
const ENV = {
  BETTER_AUTH_SECRET: 'secreto-de-pruebas-de-integracion-de-miembros-0123456789',
  BETTER_AUTH_URL: ORIGIN,
  MEMBERS_ENABLED: '1',
  BOARD_ENABLED: '1',
}
const HOUR = 60 * 60_000

let payload: Payload
const withSessions = () => createMemberAuth(db(), { env: ENV, plugins: [testUtils()] })
let auth: ReturnType<typeof withSessions>
const board = boardFixtures(() => payload)
const db = () => payload.db.drizzle

const STEP = randomUUID()
const EMPTY_STEP = randomUUID()
// Destinos propios de esta ejecución: la base es de todas las pruebas.
const seed = 1_000_000_000 + Math.floor(Math.random() * 1_000_000_000)
const [nidas, barbero] = [String(seed), String(seed + 1)]
const places: BoardPlaces = {
  targets: {
    [`dungeon:${nidas}`]: { name: 'Palacio del Rey Nidas', boss: 'Rey Nidas', level: 200 },
    [`quest:${barbero}`]: { name: 'El barbero de Anutropía', level: 180 },
    [`step:${STEP}`]: { name: 'El rey y yo', level: 200 },
    [`step:${EMPTY_STEP}`]: { name: 'Otro paso', level: null },
  },
  checklists: { 'checklist-nebuloso': { name: 'Nebuloso', steps: [STEP, EMPTY_STEP] } },
  steps: {
    [STEP]: {
      checklist: 'checklist-nebuloso',
      n: 9,
      name: 'El rey y yo',
      targets: [`dungeon:${nidas}`, `quest:${barbero}`, `step:${STEP}`],
    },
    [EMPTY_STEP]: {
      checklist: 'checklist-nebuloso',
      n: 10,
      name: 'Otro paso',
      targets: [`step:${EMPTY_STEP}`],
    },
  },
  guides: {
    'el-barbero': { name: 'El barbero de Anutropía', targets: [`quest:${barbero}`] },
  },
}

const deps = (extra: Partial<BoardDeps> = {}): BoardDeps => ({
  auth,
  db: db(),
  env: ENV,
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
const get = async (path: string, who?: Person) =>
  new Request(`${ORIGIN}${path}`, who ? { headers: await headersOf(who) } : undefined)

type Card = {
  id: string
  body: string
  state: string
  mine: boolean
  inside: boolean
  unread: boolean
  replied: boolean
  missing: number
  joined: { name: string }[]
  waiting: { id: string; name: string; asked: boolean }[]
  author: { id: string; name: string }
  target: { name: string; places: { href: string }[] }
}
const list = async (who: Person, query = '', extra?: Partial<BoardDeps>) => {
  const response = await handleBoardList(await get(`/api/tablero${query}`, who), deps(extra))
  expect(response.status).toBe(200)
  return (await response.json()) as { posts: Card[]; next: string | null; place?: unknown }
}
const HERE = `?place=step:${STEP}`
const names = (page: { posts: Card[] }) => page.posts.map((post) => post.author.name)
const mine = async (who: Person, extra?: Partial<BoardDeps>) => {
  const response = await handleBoardMine(await get('/api/tablero/mios', who), deps(extra))
  return ((await response.json()) as { posts: Card[] }).posts
}
const read = async (who: Person, id: string, extra?: Partial<BoardDeps>, query = '') =>
  handleBoardPost(await get(`/api/tablero/${id}${query}`, who), id, deps(extra))
type Thread = {
  post: Card
  conversation: null | {
    messages: { body: string; mine: boolean; author: { name: string } }[]
    joined: { person: { name: string }; at: string }[]
    before: string | null
    asked: boolean
  }
}
const thread = async (who: Person, id: string, query = '') => {
  const response = await read(who, id, {}, query)
  expect(response.status).toBe(200)
  return (await response.json()) as Thread
}
const summary = async (who: Person, query = '?checklist=checklist-nebuloso') => {
  const response = await handleBoardSummary(await get(`/api/tablero/resumen${query}`, who), deps())
  expect(response.status).toBe(200)
  return (await response.json()) as {
    server: string | null
    places: Record<
      string,
      { count: number; faces: (string | null)[]; mine: boolean; unread: boolean }
    >
  }
}
const mute = (who: Person, other: Person) =>
  db().insert(memberMute).values({ memberId: who.id, mutedId: other.id, profileId: other.profile })
const at = (kind: 'dungeon' | 'quest' | 'step', targetRef: string) => ({
  targetKind: kind,
  targetRef,
})
const DUNGEON = at('dungeon', nidas)

beforeAll(async () => {
  payload = await startPayload()
  auth = withSessions()
})
beforeEach(() => board.cleanup())
afterAll(async () => {
  await board.cleanup()
  await payload.destroy()
})

describe('quién puede leer el tablero', () => {
  const calls = {
    lista: (request: Request, extra?: Partial<BoardDeps>) => handleBoardList(request, deps(extra)),
    míos: (request: Request, extra?: Partial<BoardDeps>) => handleBoardMine(request, deps(extra)),
    destinos: (request: Request, extra?: Partial<BoardDeps>) =>
      handleBoardTargets(request, deps(extra)),
    resumen: (request: Request, extra?: Partial<BoardDeps>) =>
      handleBoardSummary(request, deps(extra)),
    anuncio: (request: Request, extra?: Partial<BoardDeps>) =>
      handleBoardPost(request, randomUUID(), deps(extra)),
  }
  it.each(Object.entries(calls))(
    'con el interruptor apagado no existe: %s',
    async (_name, call) => {
      const lin = await board.person('Lin')
      const getSession = vi.fn()
      for (const env of [
        { ...ENV, BOARD_ENABLED: '' },
        { ...ENV, BOARD_ENABLED: 'true' },
        { ...ENV, MEMBERS_ENABLED: '' },
      ]) {
        const response = await call(await get('/api/tablero', lin), {
          env,
          auth: { api: { getSession } },
        })
        expect(response.status).toBe(404)
        expect(await response.text()).toBe('')
        expect(response.headers.get('cache-control')).toBe('private, no-store')
      }
      expect(getSession).not.toHaveBeenCalled()
    },
  )

  it.each(Object.entries(calls))('sin sesión, 401: %s', async (_name, call) => {
    const response = await call(await get('/api/tablero'))
    expect(response.status).toBe(401)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })

  it('con cualquier cuenta, también gratis, y sin guardarse en ninguna caché', async () => {
    const response = await handleBoardList(
      await get('/api/tablero', await board.person('Gratis')),
      deps(),
    )
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })
})

describe('GET /api/tablero', () => {
  it('da los anuncios de un sitio por sus destinos, el más nuevo primero, con quién busca', async () => {
    const [lin, kiwi, tormo] = [
      await board.person('Lin'),
      await board.person('Kiwi'),
      await board.person('Tormo'),
    ]
    const old = await board.post(kiwi, { ...DUNGEON, createdAt: new Date(Date.now() - HOUR) })
    await board.post(tormo, at('quest', barbero))
    await board.post(tormo, at('quest', String(seed + 5)))

    const page = await list(lin, HERE)
    expect(names(page)).toEqual(['Tormo', 'Kiwi'])
    expect(page.posts[1]).toMatchObject({
      id: old.id,
      state: 'open',
      author: { id: kiwi.profile, name: 'Kiwi', breed: expect.any(String) },
      server: 'Tal Kasha',
      level: 200,
      needed: 3,
      missing: 3,
      joined: [],
      mine: false,
      inside: false,
      unread: false,
      replied: false,
      target: {
        kind: 'dungeon',
        ref: nidas,
        name: 'Palacio del Rey Nidas',
        boss: 'Rey Nidas',
        places: [{ kind: 'step', checklist: 'Nebuloso', step: 9 }],
      },
    })
    expect(names(await list(lin, '?place=guide:el-barbero'))).toEqual(['Tormo'])
  })

  it('no enseña nunca el identificador de una cuenta ni su correo ni su nombre', async () => {
    const [lin, kiwi, tormo] = [
      await board.person('Lin'),
      await board.person('Kiwi'),
      await board.person('Tormo'),
    ]
    const post = await board.post(kiwi, DUNGEON)
    await board.message(post.id, tormo, 'Voy')
    await board.message(post.id, lin, 'Yo también')
    const answers = [
      await handleBoardList(await get(`/api/tablero${HERE}`, lin), deps()),
      await handleBoardMine(await get('/api/tablero/mios', lin), deps()),
      await read(lin, post.id),
    ]
    for (const response of answers) {
      const text = await response.text()
      for (const who of [lin, kiwi, tormo]) {
        expect(text).not.toContain(who.id)
        expect(text).not.toContain(who.email)
        expect(text).not.toContain(`Cuenta de ${who.name}`)
      }
    }
  })

  it('no salen los caducados, los completos, los ocultos ni los de otro servidor si se pide uno', async () => {
    const [lin, kiwi] = [await board.person('Lin'), await board.person('Kiwi')]
    const now = Date.now()
    await board.post(kiwi, { ...DUNGEON, body: 'justo ahora', expiresAt: new Date(now) })
    await board.post(kiwi, { ...DUNGEON, status: 'full' })
    for (const hiddenBy of ['reports', 'moderator', 'block', 'author']) {
      await board.post(kiwi, { ...DUNGEON, hiddenBy })
    }
    await board.post(kiwi, { ...DUNGEON, body: 'otro servidor', server: 'Draconiros' })
    await board.post(kiwi, { ...DUNGEON, body: 'este sí', expiresAt: new Date(now + 1) })
    const bodies = async (query: string) =>
      (await list(lin, query, { now: () => now })).posts.map((post) => post.body).sort()
    expect(await bodies(HERE)).toEqual(['este sí', 'otro servidor'])
    expect(await bodies(`${HERE}&server=Tal%20Kasha`)).toEqual(['este sí'])
  })

  it('un bloqueo esconde los anuncios de los dos lados, y a esa persona en los de otros', async () => {
    const [lin, kiwi, tormo] = [
      await board.person('Lin'),
      await board.person('Kiwi'),
      await board.person('Tormo'),
    ]
    await board.post(lin, DUNGEON)
    await board.post(kiwi, DUNGEON)
    const third = await board.post(tormo, DUNGEON)
    await board.message(third.id, kiwi, 'Me apunto')
    await db()
      .update(memberPostPerson)
      .set({ joinedAt: new Date() })
      .where(and(eq(memberPostPerson.postId, third.id), eq(memberPostPerson.memberId, kiwi.id)))
    await mute(lin, kiwi)
    expect(names(await list(lin, HERE)).sort()).toEqual(['Lin', 'Tormo'])
    expect(names(await list(kiwi, HERE)).sort()).toEqual(['Kiwi', 'Tormo'])
    // La plaza sigue ocupada, pero no se dice por quién.
    const seen = (await list(lin, HERE)).posts.find((post) => post.id === third.id)!
    expect(seen).toMatchObject({ joined: [], missing: 2, replied: false })
    expect((await list(tormo, HERE)).posts.find((post) => post.id === third.id)).toMatchObject({
      joined: [{ name: 'Kiwi' }],
      missing: 2,
      replied: true,
    })
  })

  it('filtra por tipo y busca por el destino o por el sitio; un destino borrado, por su nombre', async () => {
    const [lin, kiwi] = [await board.person('Lin'), await board.person('Kiwi')]
    const word = `zz${seed}`
    await board.post(kiwi, { ...DUNGEON, body: 'mazmorra' })
    await board.post(kiwi, { ...at('quest', barbero), body: 'misión' })
    await board.post(kiwi, { ...at('step', randomUUID()), body: 'perdido', targetName: word })
    const bodies = async (query: string) =>
      (await list(lin, query)).posts.map((post) => post.body).sort()
    expect(await bodies(`${HERE}&kind=quest`)).toEqual(['misión'])
    expect(await bodies(`${HERE}&q=NIDAS`)).toEqual(['mazmorra'])
    expect(await bodies(`${HERE}&q=${encodeURIComponent('nebuloso, paso 9')}`)).toEqual([
      'mazmorra',
      'misión',
    ])
    expect(await bodies(`${HERE}&q=nada-de-esto`)).toEqual([])
    // Un destino que sigue ahí se busca por su nombre de hoy, que es el que se ve.
    await board.post(kiwi, { ...at('quest', barbero), body: 'renombrada', targetName: 'Nidas' })
    expect(await bodies(`${HERE}&q=nidas`)).toEqual(['mazmorra'])
    expect(await bodies(`?q=${word}`)).toEqual(['perdido'])
    expect((await list(lin, `?q=${word}`)).posts[0]?.target).toMatchObject({
      name: word,
      places: [],
    })
  })

  it('va por páginas sin repetir ni saltarse ninguno, aunque salgan a la vez', async () => {
    const lin = await board.person('Lin')
    const createdAt = new Date()
    const all = new Set<string>()
    for (let n = 0; n < 23; n++) all.add((await board.post(lin, { ...DUNGEON, createdAt })).id)
    const first = await list(lin, HERE)
    expect(first.posts).toHaveLength(20)
    const second = await list(lin, `${HERE}&cursor=${first.next}`)
    // Cómo se llama el sitio y para qué se busca gente en él, solo con la primera página.
    expect(first.place).toMatchObject({
      kind: 'step',
      step: 9,
      name: 'El rey y yo',
      targets: [
        { kind: 'dungeon', ref: nidas, boss: 'Rey Nidas' },
        { kind: 'quest', ref: barbero },
        { kind: 'step', ref: STEP },
      ],
    })
    expect(second.place).toBeUndefined()
    expect((await list(lin)).place).toBeUndefined()
    expect(second.next).toBeNull()
    expect(new Set([...first.posts, ...second.posts].map((post) => post.id))).toEqual(all)
  })

  it.each([
    ['?place=step:9', 400],
    ['?place=guide:no-existe', 404],
    [`?place=step:${randomUUID()}`, 404],
    ['?server=Inventado', 400],
    ['?kind=otra', 400],
    [`?q=${'a'.repeat(101)}`, 400],
    ['?cursor=x', 400],
  ])('%s responde %i', async (query, status) => {
    const lin = await board.person('Lin')
    const response = await handleBoardList(await get(`/api/tablero${query}`, lin), deps())
    expect(response.status).toBe(status)
  })
})

describe('GET /api/tablero/[id]', () => {
  it('un extraño ve el anuncio, pero ni un mensaje; solo que ya hay conversación', async () => {
    const [stranger, kiwi, lin] = [
      await board.person('Extraño'),
      await board.person('Kiwi'),
      await board.person('Lin'),
    ]
    const post = await board.post(kiwi, DUNGEON)
    await board.message(post.id, lin, 'Mi secreto es este')
    const response = await read(stranger, post.id)
    const text = await response.text()
    expect(text).not.toContain('secreto')
    expect(JSON.parse(text)).toMatchObject({
      post: { id: post.id, inside: false, replied: true },
      conversation: null,
    })
  })

  it('el autor y quien respondió leen todo lo anterior, en orden, y quién se sumó', async () => {
    const [kiwi, lin, tormo] = [
      await board.person('Kiwi'),
      await board.person('Lin'),
      await board.person('Tormo'),
    ]
    const post = await board.post(kiwi, DUNGEON)
    const when = (minutes: number) => ({ createdAt: new Date(Date.now() - minutes * 60_000) })
    await board.message(post.id, lin, 'primero', when(3))
    await board.message(post.id, kiwi, 'segundo', when(2))
    await board.message(post.id, tormo, 'tercero', when(1))
    await db()
      .update(memberPostPerson)
      .set({ joinedAt: new Date() })
      .where(and(eq(memberPostPerson.postId, post.id), eq(memberPostPerson.memberId, lin.id)))
    for (const who of [kiwi, tormo]) {
      const { conversation } = await thread(who, post.id)
      expect(conversation?.messages.map((one) => one.body)).toEqual([
        'primero',
        'segundo',
        'tercero',
      ])
      expect(conversation?.messages.map((one) => one.mine)).toEqual(
        [lin, kiwi, tormo].map((writer) => writer === who),
      )
      expect(conversation?.joined).toMatchObject([{ person: { name: 'Lin' } }])
    }
  })

  it('en la conversación no salen los mensajes ocultos ni los de alguien bloqueado', async () => {
    const [kiwi, lin, tormo] = [
      await board.person('Kiwi'),
      await board.person('Lin'),
      await board.person('Tormo'),
    ]
    const post = await board.post(kiwi, DUNGEON)
    await board.message(post.id, lin, 'de Lin', { createdAt: new Date(Date.now() - HOUR) })
    await board.message(post.id, tormo, 'de Tormo')
    await board.message(post.id, tormo, 'oculto', { hiddenBy: 'moderator' })
    await mute(tormo, lin)
    const bodies = async (who: Person) =>
      (await thread(who, post.id)).conversation!.messages.map((one) => one.body)
    expect(await bodies(lin)).toEqual(['de Lin'])
    expect(await bodies(tormo)).toEqual(['de Tormo'])
    expect(await bodies(kiwi)).toEqual(['de Lin', 'de Tormo'])
  })

  it('solo el autor ve quién espera a que lo sumen, por quien escribió antes', async () => {
    const kiwi = await board.person('Kiwi')
    const post = await board.post(kiwi, DUNGEON)
    const [lin, tormo, sumada, quitada, bloqueada, oculta] = [
      await board.person('Lin'),
      await board.person('Tormo'),
      await board.person('Sumada'),
      await board.person('Quitada'),
      await board.person('Bloqueada'),
      await board.person('Oculta'),
    ]
    await board.message(post.id, kiwi, 'Hola')
    for (const who of [tormo, lin, sumada, quitada, bloqueada]) {
      await board.message(post.id, who, `de ${who.name}`)
    }
    await board.message(post.id, tormo, 'Quiero unirme al grupo.')
    await board.message(post.id, tormo, 'otra vez')
    await board.message(post.id, oculta, 'oculto', { hiddenBy: 'moderator' })
    const set = (who: Person, values: Partial<typeof memberPostPerson.$inferInsert>) =>
      db()
        .update(memberPostPerson)
        .set(values)
        .where(and(eq(memberPostPerson.postId, post.id), eq(memberPostPerson.memberId, who.id)))
    await set(sumada, { joinedAt: new Date() })
    await set(quitada, { leftAt: new Date() })
    await mute(kiwi, bloqueada)
    const waiting = [
      { id: tormo.profile, name: 'Tormo', asked: true },
      { id: lin.profile, name: 'Lin', asked: false },
    ]
    expect((await thread(kiwi, post.id)).post.waiting).toMatchObject(waiting)
    expect((await mine(kiwi))[0]?.waiting).toMatchObject(waiting)
    const own = (await list(kiwi, HERE)).posts.find(({ id }) => id === post.id)
    expect(own?.waiting).toMatchObject(waiting)
    // Ni quien espera ni un extraño lo saben: solo que ya hay conversación.
    expect((await thread(lin, post.id)).post.waiting).toEqual([])
    const others = await list(await board.person('Extraño'), HERE)
    expect(others.posts.find(({ id }) => id === post.id)?.waiting).toEqual([])
    // Completo o caducado no se puede sumar a nadie.
    await db().update(memberPost).set({ status: 'full' }).where(eq(memberPost.id, post.id))
    expect((await thread(kiwi, post.id)).post.waiting).toEqual([])
    const expiresAt = new Date(Date.now() - HOUR)
    await db()
      .update(memberPost)
      .set({ status: 'open', expiresAt })
      .where(eq(memberPost.id, post.id))
    expect((await thread(kiwi, post.id)).post.waiting).toEqual([])
  })

  it('una conversación larga llega por partes, de lo último a lo primero', async () => {
    const [kiwi, lin] = [await board.person('Kiwi'), await board.person('Lin')]
    const post = await board.post(kiwi, DUNGEON)
    await board.message(post.id, lin, '0', { createdAt: new Date(1_800_000_000_000) })
    await db()
      .insert(memberPostMessage)
      .values(
        Array.from({ length: 104 }, (_, n) => ({
          postId: post.id,
          memberId: lin.id,
          body: String(n + 1),
          createdAt: new Date(1_800_000_000_000 + n + 1),
        })),
      )
    const last = (await thread(kiwi, post.id)).conversation!
    expect(last.messages.map((one) => one.body)).toEqual(
      Array.from({ length: 100 }, (_, n) => String(n + 5)),
    )
    const first = (await thread(kiwi, post.id, `?before=${last.before}`)).conversation!
    expect(first.messages.map((one) => one.body)).toEqual(['0', '1', '2', '3', '4'])
    expect(first.before).toBeNull()
  })

  it('dice quién pidió unirse aunque su mensaje no vaya en esa página', async () => {
    const [kiwi, lin] = [await board.person('Kiwi'), await board.person('Lin')]
    const post = await board.post(kiwi, DUNGEON)
    await board.message(post.id, kiwi, 'Hola')
    // Lo que escriba el autor o quien va por libre no es una petición.
    await board.message(post.id, lin, '¿A qué hora?')
    const asks = async () => ({
      author: (await thread(kiwi, post.id)).conversation!.asked,
      waiting: (await thread(kiwi, post.id)).post.waiting.map(({ asked }) => asked),
      reader: (await thread(lin, post.id)).conversation!.asked,
    })
    expect(await asks()).toEqual({ author: false, waiting: [false], reader: false })
    const asked = await board.message(post.id, lin, JOIN_TEXT, { createdAt: new Date(1) })
    await db()
      .insert(memberPostMessage)
      .values(
        Array.from({ length: 100 }, (_, n) => ({
          postId: post.id,
          memberId: lin.id,
          body: String(n),
        })),
      )
    const { messages } = (await thread(lin, post.id)).conversation!
    expect(messages.map(({ body }) => body)).not.toContain(JOIN_TEXT)
    expect(await asks()).toEqual({ author: false, waiting: [true], reader: true })
    // Oculto, ya no se lee ni cuenta.
    await db()
      .update(memberPostMessage)
      .set({ hiddenBy: 'moderator' })
      .where(eq(memberPostMessage.id, asked.id))
    expect(await asks()).toEqual({ author: false, waiting: [false], reader: false })
  })

  it('caducado, lo leen siete días su autor y quien respondió, y nadie más', async () => {
    const [kiwi, lin, stranger] = [
      await board.person('Kiwi'),
      await board.person('Lin'),
      await board.person('Extraño'),
    ]
    const post = await board.post(kiwi, DUNGEON)
    await board.message(post.id, lin, 'Hola')
    const expires = post.expiresAt.getTime()
    const statusAt = async (who: Person, now: number) =>
      (await read(who, post.id, { now: () => now })).status
    expect(await statusAt(stranger, expires - 1)).toBe(200)
    expect(await statusAt(stranger, expires)).toBe(404)
    for (const who of [kiwi, lin]) {
      const response = await read(who, post.id, { now: () => expires })
      expect(await response.json()).toMatchObject({
        post: { state: 'expired' },
        conversation: { messages: [{ body: 'Hola' }] },
      })
      expect(await statusAt(who, expires + CLOSED_THREAD_MS - 1)).toBe(200)
      expect(await statusAt(who, expires + CLOSED_THREAD_MS)).toBe(404)
    }
  })

  it('completo, un extraño ve el anuncio y su gente sigue leyendo', async () => {
    const [kiwi, lin, stranger] = [
      await board.person('Kiwi'),
      await board.person('Lin'),
      await board.person('Extraño'),
    ]
    const post = await board.post(kiwi, { ...DUNGEON, status: 'full' })
    await board.message(post.id, lin, 'Hola')
    expect(await thread(stranger, post.id)).toMatchObject({
      post: { state: 'full' },
      conversation: null,
    })
    expect((await thread(lin, post.id)).conversation?.messages).toHaveLength(1)
  })

  it('no existe para quien está bloqueado con su autor, aunque hubiera respondido', async () => {
    const [kiwi, lin] = [await board.person('Kiwi'), await board.person('Lin')]
    const post = await board.post(kiwi, DUNGEON)
    await board.message(post.id, lin, 'Hola')
    await mute(kiwi, lin)
    expect((await read(lin, post.id)).status).toBe(404)
    expect(await mine(lin)).toEqual([])
    expect((await thread(kiwi, post.id)).conversation?.messages).toEqual([])
  })

  it('oculto, inventado o con otra forma responden lo mismo', async () => {
    const [kiwi, lin] = [await board.person('Kiwi'), await board.person('Lin')]
    const hidden = await board.post(kiwi, { ...DUNGEON, hiddenBy: 'reports' })
    const answers = await Promise.all(
      [hidden.id, randomUUID(), 'x', `${hidden.id}'--`].map(async (id) => {
        const response = await read(lin, id)
        return [response.status, await response.text()]
      }),
    )
    expect(new Set(answers.map(String))).toEqual(new Set([`404,{"error":"not_found"}`]))
    expect((await read(kiwi, hidden.id)).status).toBe(404)
  })
})

describe('GET /api/tablero/mios', () => {
  it('da mis anuncios y donde respondí, lo último que se movió primero, también lo caducado', async () => {
    const [lin, kiwi] = [await board.person('Lin'), await board.person('Kiwi')]
    const ago = (hours: number) => new Date(Date.now() - hours * HOUR)
    const expired = await board.post(lin, { ...DUNGEON, createdAt: ago(80) })
    const gone = await board.post(lin, { ...DUNGEON, createdAt: ago(24 * 11) })
    const answered = await board.post(kiwi, { ...DUNGEON, createdAt: ago(20) })
    const own = await board.post(lin, { ...DUNGEON, createdAt: ago(10) })
    await board.post(kiwi, DUNGEON)
    await board.message(answered.id, lin, 'Voy', { createdAt: ago(2) })
    const posts = await mine(lin)
    expect(posts.map((post) => [post.id, post.state, post.mine])).toEqual([
      [answered.id, 'open', false],
      [own.id, 'open', true],
      [expired.id, 'expired', true],
    ])
    expect(posts.map((post) => post.id)).not.toContain(gone.id)
  })
})

describe('lo que falta por leer', () => {
  it('cuenta lo que escribieron los demás desde la última lectura, y sale en /api/me', async () => {
    const [lin, kiwi, tormo] = [
      await board.person('Lin'),
      await board.person('Kiwi'),
      await board.person('Tormo'),
    ]
    const post = await board.post(lin, DUNGEON)
    const past = new Date(Date.now() - HOUR)
    await db()
      .update(memberPostPerson)
      .set({ lastReadAt: past })
      .where(eq(memberPostPerson.postId, post.id))
    const headers = await headersOf(lin)
    const mineNow = async () => {
      const account = await getAccount(headers, { auth, db: db(), env: ENV })
      return account.signedIn ? account.board : undefined
    }
    const unread = async () => (await mineNow())?.unread
    expect(await unread()).toBe(0)
    await board.message(post.id, lin, 'lo mío no cuenta')
    await board.message(post.id, tormo, 'oculto', { hiddenBy: 'reports' })
    expect(await unread()).toBe(0)
    expect(await mineNow()).not.toHaveProperty('latest')
    await board.message(post.id, kiwi, 'esto sí')
    const last = await board.message(post.id, kiwi, 'y esto también')
    expect(await mineNow()).toMatchObject({
      unread: 1,
      latest: {
        id: last.id,
        post: post.id,
        target: post.targetName,
        name: 'Kiwi',
        head: expect.any(String),
        body: 'y esto también',
      },
    })
    expect((await mine(lin))[0]).toMatchObject({ unread: true })
    expect((await summary(lin)).places[STEP]).toMatchObject({ mine: true, unread: true })
    await mute(lin, kiwi)
    expect(await unread()).toBe(0)
    expect(await mineNow()).not.toHaveProperty('latest')
    // Con el interruptor apagado, /api/me es como siempre.
    const off = await getAccount(headers, {
      auth,
      db: db(),
      env: { ...ENV, BOARD_ENABLED: '' },
    })
    expect(off).not.toHaveProperty('board')
  })
})

describe('cuando el autor suma a alguien', () => {
  it('lo dice /api/me a esa persona hasta que abre la conversación, y a nadie más', async () => {
    const [kiwi, lin] = [await board.person('Kiwi'), await board.person('Lin')]
    const post = await board.post(kiwi, DUNGEON)
    await board.message(post.id, lin, 'Quiero unirme al grupo.')
    const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000)
    const update = (values: Partial<typeof memberPostPerson.$inferInsert>) =>
      db()
        .update(memberPostPerson)
        .set(values)
        .where(and(eq(memberPostPerson.postId, post.id), eq(memberPostPerson.memberId, lin.id)))
    const boardOf = async (who: Person) => {
      const account = await getAccount(await headersOf(who), { auth, db: db(), env: ENV })
      return account.signedIn ? account.board : undefined
    }
    await update({ lastReadAt: ago(30) })
    expect(await boardOf(lin)).not.toHaveProperty('added')
    const joinedAt = ago(10)
    await update({ joinedAt })
    const added = {
      id: `${post.id}:${joinedAt.getTime()}`,
      post: post.id,
      target: post.targetName,
      name: 'Kiwi',
      head: expect.any(String),
    }
    // No es algo por leer: ni cuenta ni es una respuesta.
    expect(await boardOf(lin)).toMatchObject({ unread: 0, added })
    expect(await boardOf(lin)).not.toHaveProperty('latest')
    expect(await boardOf(kiwi)).not.toHaveProperty('added')
    // Si además le escribe, son dos cosas.
    await board.message(post.id, kiwi, '¡Vamos!')
    expect(await boardOf(lin)).toMatchObject({ unread: 1, added, latest: { body: '¡Vamos!' } })
    await update({ lastReadAt: joinedAt })
    expect(await boardOf(lin)).not.toHaveProperty('added')
    // Fuera del grupo, con un bloqueo o cuando ya no se puede leer, nada.
    await update({ lastReadAt: ago(30), joinedAt: null, leftAt: ago(5) })
    expect(await boardOf(lin)).not.toHaveProperty('added')
    await update({ joinedAt: ago(1) })
    expect(await boardOf(lin)).toHaveProperty('added')
    await db()
      .update(memberPost)
      .set({ expiresAt: new Date(Date.now() - CLOSED_THREAD_MS - HOUR) })
      .where(eq(memberPost.id, post.id))
    expect(await boardOf(lin)).not.toHaveProperty('added')
    await db()
      .update(memberPost)
      .set({ expiresAt: new Date(Date.now() + HOUR) })
      .where(eq(memberPost.id, post.id))
    await mute(kiwi, lin)
    expect(await boardOf(lin)).not.toHaveProperty('added')
  })
})

describe('GET /api/tablero/destinos', () => {
  const find = async (query: string) =>
    handleBoardTargets(
      await get(`/api/tablero/destinos${query}`, await board.person('Lin')),
      deps(),
    )

  it('dice para qué se puede publicar, aunque nadie busque gente para ello', async () => {
    const response = await find('?q=barbero')
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    const { targets } = (await response.json()) as { targets: unknown[] }
    expect(targets).toMatchObject([
      { kind: 'quest', ref: barbero, name: 'El barbero de Anutropía', level: 180 },
    ])
  })

  it.each(['', '?q=', '?q=%20', `?q=${'a'.repeat(101)}`])('%j responde 400', async (query) => {
    expect((await find(query)).status).toBe(400)
  })
})

describe('GET /api/tablero/resumen', () => {
  it('cuenta por paso los anuncios abiertos de mi servidor, con hasta tres caras', async () => {
    const lin = await board.person('Lin')
    for (const name of ['Kiwi', 'Tormo', 'Bruma', 'Runa']) {
      await board.post(await board.person(name), DUNGEON)
    }
    const kiwi = await board.person('Kiwi 2')
    await board.post(kiwi, { ...at('step', STEP) })
    await board.post(kiwi, { ...at('step', STEP), server: 'Draconiros' })
    await board.post(kiwi, { ...at('step', STEP), status: 'full' })
    const page = await summary(lin)
    expect(page.server).toBe('Tal Kasha')
    expect(page.places).toEqual({
      [STEP]: { count: 5, faces: Array(3).fill(expect.any(String)), mine: false, unread: false },
    })
    expect((await summary(lin, '?guide=el-barbero')).places).toEqual({})
  })

  it('sin servidor en su personaje, cuenta los de todos', async () => {
    const lin = await board.person('Lin', { server: null })
    await board.post(await board.person('Sisa'), { ...DUNGEON, server: 'Draconiros' })
    expect(await summary(lin)).toMatchObject({ server: null, places: { [STEP]: { count: 1 } } })
  })

  it.each([
    ['', 400],
    ['?checklist=checklist-nebuloso&guide=el-barbero', 400],
    ['?checklist=no-existe', 404],
    ['?guide=constructor', 404],
  ])('%j responde %i', async (query, status) => {
    const lin = await board.person('Lin')
    const response = await handleBoardSummary(
      await get(`/api/tablero/resumen${query}`, lin),
      deps(),
    )
    expect(response.status).toBe(status)
  })
})

describe('eliminar la cuenta', () => {
  it('borra en el momento también lo reportado y lo que su autor borró a la espera de revisión', async () => {
    const [lin, kiwi] = [await board.person('Lin'), await board.person('Kiwi')]
    const ids: string[] = []
    for (const hiddenBy of ['author', 'reports', null]) {
      const post = await board.post(lin, { ...DUNGEON, hiddenBy })
      const message = await board.message(post.id, kiwi, 'Hola')
      await db()
        .insert(memberPostReport)
        .values([
          { postId: post.id, reporterId: kiwi.id, reason: 'offensive' },
          { postId: post.id, messageId: message.id, reporterId: lin.id, reason: 'spam' },
        ])
      ids.push(post.id)
    }
    expect(
      await deleteAccountData(db(), { memberId: lin.id, email: lin.email, rateKeys: [] }),
    ).toBe(true)
    for (const id of ids) {
      for (const [table, column] of [
        [memberPost, memberPost.id],
        [memberPostPerson, memberPostPerson.postId],
        [memberPostMessage, memberPostMessage.postId],
        [memberPostReport, memberPostReport.postId],
      ] as const) {
        expect(await db().select().from(table).where(eq(column, id))).toEqual([])
      }
    }
  })
})
