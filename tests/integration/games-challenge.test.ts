import { randomUUID } from 'node:crypto'

import { and, eq, inArray } from '@payloadcms/db-postgres/drizzle'
import type { Payload } from 'payload'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import {
  handleChallenge,
  handleChallengeAnswer,
  handleGameAnswer,
  handleGameStart,
  handleLadder,
  handleMemberLadder,
} from '@/lib/games/http'
import { gameImage } from '@/lib/games/images'
import { MAPS, MONSTERS } from '@/lib/games/pool'
import type { Ladder } from '@/lib/games/protocol'
import { deleteAccountData, exportAccountData } from '@/lib/members/account-data'
import type { RouteDeps } from '@/lib/members/route'
import {
  member,
  memberBlock,
  memberCommentBlock,
  memberGame,
  memberProfile,
} from '@/lib/members/schema'

import { startPayload } from './payload'

// El reto del día con cuenta y la clasificación del mes, por HTTP y contra la base: una ronda se
// contesta una vez, el reloj no se para al salir y solo cuentan los retos del mes.
const ORIGIN = 'http://localhost:3000'
const ENV = {
  BETTER_AUTH_SECRET: 'secreto-de-pruebas-de-integracion-de-miembros-0123456789',
  BETTER_AUTH_URL: ORIGIN,
  MEMBERS_ENABLED: '1',
}

let payload: Payload
const db = () => payload.db.drizzle
const created: string[] = []
/** El reloj del servidor. Cada prueba tiene su mes, y así su clasificación. */
let now = new Date()
let month = 0
beforeEach(() => {
  now = new Date(Date.UTC(2031, (month += 1), 10, 12))
})
const pass = (seconds: number) => (now = new Date(now.getTime() + seconds * 1000))

beforeAll(async () => {
  payload = await startPayload()
})
afterAll(async () => {
  if (created.length > 0) await db().delete(member).where(inArray(member.id, created))
  await payload.destroy()
})

const deps = (): RouteDeps => ({
  db: db(),
  env: ENV,
  now: () => now.getTime(),
  auth: {
    api: {
      getSession: async ({ headers }) => {
        const id = headers.get('x-miembro')
        return id ? { user: { id, name: 'Cuenta', email: `${id}@torrentearcano.test` } } : null
      },
    },
  },
})

/** Una cuenta con su personaje; sin clase, todavía no lo ha creado. */
async function person(name: string, breedId: number | null = 1): Promise<string> {
  const id = `juegos-${randomUUID()}`
  await db()
    .insert(member)
    .values({ id, name: `Cuenta de ${name}`, email: `${id}@torrentearcano.test` })
  created.push(id)
  await db()
    .insert(memberProfile)
    .values({ memberId: id, name, isDefault: true, breedId, gender: 'f', server: 'Tal Kasha' })
  return id
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Answered = { status: number; body: any; cache: string | null }
async function call(
  handler: typeof handleGameStart,
  who: string | null,
  body?: unknown,
  origin = ORIGIN,
): Promise<Answered> {
  const headers = new Headers(who ? { 'x-miembro': who } : undefined)
  if (body !== undefined) {
    headers.set('origin', origin)
    headers.set('content-type', 'application/json')
  }
  const response = await handler(
    new Request(`${ORIGIN}/api/juegos/x`, {
      headers,
      ...(body !== undefined && { method: 'POST', body: JSON.stringify(body) }),
    }),
    deps(),
  )
  const text = await response.text()
  return {
    status: response.status,
    body: text ? JSON.parse(text) : null,
    cache: response.headers.get('cache-control'),
  }
}
const start = (who: string | null, game = 'mapa', token?: string) =>
  call(handleChallenge, who, { game, ...(token && { token }) })
const answer = (who: string | null, token: string, given: unknown, elapsed = 0) =>
  call(handleChallengeAnswer, who, { token, answer: given, elapsed })

const mapOf = (image: string) => MAPS.find((map) => gameImage('mapa', map.id) === image)!
const monsterOf = (image: string) =>
  MONSTERS.find((monster) => gameImage('pixeles', monster.gfxId) === image)!
const wrongFor = (name: string) => (name === 'Tofu' ? 'Jalató' : 'Tofu')

/** Contesta el reto de hoy: acierta las `right` primeras rondas y deja pasar el resto. */
async function play(who: string, right: number, game = 'mapa', rounds = 5) {
  let token: string | undefined
  let last: Answered | undefined
  for (let round = 0; round < rounds; round += 1) {
    const shown = (await start(who, game, token)).body
    const { image } = shown.round
    const good = game === 'mapa' ? [mapOf(image).x, mapOf(image).y] : monsterOf(image).name
    last = await answer(who, shown.token, round < right ? good : null)
    token = last.body.token
  }
  return last!.body
}
const ladder = async (who: string | null): Promise<Ladder> =>
  (await call(who ? handleMemberLadder : handleLadder, who)).body
const rowOf = async (who: string, game = 'mapa') =>
  (
    await db()
      .select()
      .from(memberGame)
      .where(and(eq(memberGame.memberId, who), eq(memberGame.game, game)))
  )[0]

describe('el reto del día', () => {
  it('sin cuenta es un 401, y con otro origen un 403', async () => {
    expect((await start(null)).status).toBe(401)
    const lin = await person('Lin')
    const { token } = (await start(lin)).body
    expect((await answer(null, token, null)).status).toBe(401)
    const foreign = await call(handleChallenge, lin, { game: 'mapa' }, 'https://otra.test')
    expect(foreign.status).toBe(403)
  })

  it('es el mismo para todos, se juega una vez y mañana hay otro', async () => {
    const [lin, kiwi] = [await person('Lin'), await person('Kiwi')]
    const first = await start(lin)
    expect(first.status).toBe(200)
    expect(first.body).toEqual({
      token: expect.any(String),
      round: { image: expect.any(String) },
      day: now.toISOString().slice(0, 10),
      at: 0,
      total: 0,
      elapsed: 0,
    })
    expect((await start(kiwi)).body.round).toEqual(first.body.round)

    const end = await play(lin, 5)
    expect(end).toMatchObject({ points: 1000, total: 5000 })
    expect(end.token).toBeUndefined()
    expect(await rowOf(lin)).toMatchObject({ round: 5, points: 5000, open: false })
    const again = await start(lin)
    expect(again).toMatchObject({ status: 409, body: { error: 'played' } })
    // Sale del secreto del servidor: con otro, es otro.
    const elsewhere: typeof handleChallenge = (request, given) =>
      handleChallenge(request, {
        ...given,
        env: { ...ENV, BETTER_AUTH_SECRET: 'otro-secreto-de-pruebas-de-integracion-0123456789' },
      })
    const other = await call(elsewhere, await person('Mia'), { game: 'mapa' })
    expect(other.body.round).not.toEqual(first.body.round)
    // El otro juego es otro reto.
    expect((await start(lin, 'monstruo')).status).toBe(200)
    pass(86_400)
    expect((await start(lin)).body).toMatchObject({ at: 0, total: 0 })
  })

  it('una ronda se contesta una vez, y la siguiente no se enseña hasta pedirla', async () => {
    const lin = await person('Lin')
    const { token, round } = (await start(lin)).body
    const first = await answer(lin, token, null)
    expect(first.body).toMatchObject({ points: 0, total: 0, token: expect.any(String) })
    expect(first.body.round).toBeUndefined()
    // Con la respuesta ya vista, ni la misma ronda ni la siguiente sin enseñar.
    const { x, y } = mapOf(round.image)
    expect(await answer(lin, token, [x, y])).toMatchObject({
      status: 409,
      body: { error: 'stale' },
    })
    expect((await answer(lin, first.body.token, [x, y])).status).toBe(409)
    expect(await rowOf(lin)).toMatchObject({ round: 1, points: 0 })
    expect((await start(lin, 'mapa', first.body.token)).body).toMatchObject({ at: 1, total: 0 })
  })

  it('dos respuestas a la vez cuentan como una', async () => {
    const lin = await person('Lin')
    const { token, round } = (await start(lin)).body
    const { x, y } = mapOf(round.image)
    const both = await Promise.all([answer(lin, token, [x, y]), answer(lin, token, [x, y])])
    expect(both.map(({ status }) => status).sort()).toEqual([200, 409])
    expect(await rowOf(lin)).toMatchObject({ round: 1, points: 1000 })
  })

  it('recargar sigue en la misma ronda con el reloj en marcha', async () => {
    const lin = await person('Lin')
    const first = (await start(lin, 'monstruo')).body
    pass(12)
    const resumed = (await start(lin, 'monstruo')).body
    expect(resumed).toMatchObject({ round: first.round, at: 0, elapsed: 12 })
    pass(60)
    expect((await start(lin, 'monstruo')).body.elapsed).toBe(30)
  })

  it('los segundos y los fallos los lleva el servidor', async () => {
    const lin = await person('Lin')
    const { token, round } = (await start(lin, 'monstruo')).body
    const { name } = monsterOf(round.image)
    const miss = await answer(lin, token, wrongFor(name))
    expect(miss.body).toEqual({ ok: false, token: expect.any(String) })
    pass(20)
    // Dice que tardó 0 segundos y manda el token de antes del fallo: cuentan 15 y un fallo.
    const { body } = await answer(lin, token, name, 0)
    expect(body).toMatchObject({ ok: true, points: 550, total: 550 })
  })

  it('una respuesta que llega con la ronda acabada no vale nada', async () => {
    const lin = await person('Lin')
    const map = (await start(lin)).body
    const { x, y } = mapOf(map.round.image)
    pass(3600)
    const late = await answer(lin, map.token, [x, y])
    expect(late.body).toMatchObject({ points: 0, total: 0, distance: null, answer: { x, y } })
    const monster = (await start(lin, 'monstruo')).body
    pass(3600)
    // Ni siquiera un nombre que no era deja seguir probando.
    const wrong = await answer(lin, monster.token, 'Otro')
    expect(wrong.body).toMatchObject({ ok: false, points: 0, total: 0 })
    expect(await rowOf(lin, 'monstruo')).toMatchObject({ round: 1, points: 0 })
  })

  it('la que sale justo al acabar el tiempo cuenta, aunque la imagen y la red tardaran', async () => {
    const lin = await person('Lin')
    const { token, round } = (await start(lin)).body
    pass(98)
    const { x, y } = mapOf(round.image)
    expect((await answer(lin, token, [x, y], 90)).body.points).toBe(1000)
  })

  it('el que empieza antes de medianoche se acaba después, pero no al día siguiente', async () => {
    const lin = await person('Lin')
    // 23:59 en Madrid.
    now = new Date(Date.UTC(2031, month, 10, 21, 59))
    if (
      new Intl.DateTimeFormat('es', { timeZone: 'Europe/Madrid', hour: 'numeric' }).format(now) !==
      '23'
    ) {
      now = new Date(now.getTime() + 3_600_000)
    }
    const { token, day } = (await start(lin)).body
    pass(120)
    const next = await answer(lin, token, null)
    expect(next.status).toBe(200)
    const second = await start(lin, 'mapa', next.body.token)
    expect(second.body).toMatchObject({ day, at: 1 })
    pass(11 * 60)
    expect((await answer(lin, second.body.token, null)).status).toBe(409)
    expect((await start(lin, 'mapa', second.body.token)).status).toBe(409)
    // Sin token empieza el de hoy.
    const fresh = (await start(lin)).body
    expect(fresh.at).toBe(0)
    expect(fresh.day > day).toBe(true)
  })

  it('un token de otro juego o de una partida libre no sigue el reto', async () => {
    const lin = await person('Lin')
    const { token } = (await start(lin, 'monstruo')).body
    expect((await start(lin, 'mapa', token)).status).toBe(400)
    const free = await call(handleGameStart, lin, { game: 'mapa' })
    expect((await start(lin, 'mapa', free.body.token)).status).toBe(400)
    expect((await start(lin, 'mapa', 'x')).status).toBe(400)
  })

  it('las partidas libres no guardan nada', async () => {
    const lin = await person('Lin')
    const free = await call(handleGameStart, lin, { game: 'mapa' })
    const freeAnswer = { token: free.body.token, answer: null, elapsed: 0 }
    expect((await call(handleGameAnswer, lin, freeAnswer)).status).toBe(200)
    expect((await answer(lin, free.body.token, null)).status).toBe(400)
    expect(await rowOf(lin)).toBeUndefined()
  })
})

describe('la clasificación del mes', () => {
  it('suma los retos del mes de cada juego, con el personaje y sin la cuenta', async () => {
    const [lin, kiwi, zoe] = [await person('Lin'), await person('Kiwi'), await person('Zoe')]
    // El mes pasado no cuenta.
    pass(-15 * 86_400)
    await play(zoe, 5)
    pass(15 * 86_400)
    await play(lin, 2)
    await play(kiwi, 3)
    pass(86_400)
    await play(lin, 2)
    await play(zoe, 0)

    const all = await call(handleLadder, null)
    expect(all.cache).toBe('public, max-age=0, s-maxage=60')
    expect(all.body).toEqual({
      month: now.toISOString().slice(0, 7),
      games: {
        mapa: [
          {
            place: 1,
            name: 'Lin',
            server: 'Tal Kasha',
            head: expect.any(String),
            points: 4000,
            days: 2,
          },
          {
            place: 2,
            name: 'Kiwi',
            server: 'Tal Kasha',
            head: expect.any(String),
            points: 3000,
            days: 1,
          },
        ],
        monstruo: [],
      },
      me: null,
    })
    const mine = await call(handleMemberLadder, kiwi)
    expect(mine.cache).toBe('private, no-store')
    expect(mine.body.games.mapa.map((row: { mine?: true }) => row.mine)).toEqual([undefined, true])
    expect(mine.body.me).toEqual({ character: true, today: { mapa: null, monstruo: null } })
    expect((await ladder(zoe)).me!.today.mapa).toEqual({ round: 5, points: 0 })
    expect(JSON.stringify(mine.body)).not.toMatch(/Cuenta|@|juegos-/)
  })

  it('un empate comparte puesto, y quien no está arriba sale con el suyo', async () => {
    const people: string[] = []
    for (let at = 0; at < 11; at += 1) people.push(await person(`P${String(at).padStart(2, '0')}`))
    const last = await person('Última')
    for (const who of people) await play(who, 2, 'mapa', 2)
    await play(last, 1, 'mapa', 1)
    const rows = (await ladder(last)).games.mapa
    expect(rows).toHaveLength(11)
    expect(rows.slice(0, 10).every((row) => row.place === 1)).toBe(true)
    expect(rows[10]).toMatchObject({ name: 'Última', place: 12, mine: true })
    expect((await ladder(null)).games.mapa).toHaveLength(10)
  })

  it('sin personaje o bloqueado no sale ni ocupa puesto', async () => {
    const [bare, muted, blocked, lin] = [
      await person('Sin clase', null),
      await person('Callada'),
      await person('Bloqueada'),
      await person('Lin'),
    ]
    for (const who of [bare, muted, blocked]) await play(who, 5)
    await play(lin, 1)
    await db().insert(memberCommentBlock).values({ memberId: muted, blockedBy: 'prueba' })
    await db().insert(memberBlock).values({ memberId: blocked, blockedBy: 'prueba' })
    expect((await ladder(null)).games.mapa).toMatchObject([{ name: 'Lin', place: 1 }])
    expect((await ladder(bare)).me).toMatchObject({
      character: false,
      today: { mapa: { round: 5, points: 5000 } },
    })
  })

  it('la del miembro pide sesión', async () => {
    expect((await call(handleMemberLadder, null)).status).toBe(401)
  })
})

describe('los datos de la cuenta', () => {
  it('los retos salen en la descarga y se van con la cuenta', async () => {
    const lin = await person('Lin')
    await play(lin, 1, 'mapa', 2)
    const day = now.toISOString().slice(0, 10)
    const data = await exportAccountData(db(), lin, now)
    expect(data!.games).toEqual([{ game: 'mapa', day, rounds: 2, points: 1000 }])
    await deleteAccountData(db(), {
      memberId: lin,
      email: `${lin}@torrentearcano.test`,
      rateKeys: [],
    })
    expect(await rowOf(lin)).toBeUndefined()
  })
})
