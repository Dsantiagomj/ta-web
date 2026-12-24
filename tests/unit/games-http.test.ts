import { beforeEach, describe, expect, it, vi } from 'vitest'

import { gameDay } from '@/lib/games/deal'
import { emptyRecord, parseRecord, type GameRecord } from '@/lib/games/record'
import { handleGameAnswer, handleGameStart, type GameDeps } from '@/lib/games/http'
import { gameImage } from '@/lib/games/images'
import { MAPS, MONSTERS } from '@/lib/games/pool'
import { FREE_GAMES } from '@/lib/games/rules'

const env = { BETTER_AUTH_SECRET: 'x'.repeat(40), BETTER_AUTH_URL: 'https://web.test' }
const TODAY = new Date('2026-12-24T12:00:00Z')

let cookie = ''
let premium = vi.fn(async () => false)
let now = TODAY
const deps = (): GameDeps => ({ env, now, isPremium: premium })

beforeEach(() => {
  cookie = ''
  premium = vi.fn(async () => false)
  now = TODAY
})

/** Una petición como la del navegador: su Origin y sus cookies, que se ponen al día al volver. */
async function call(
  handler: typeof handleGameStart,
  body: unknown,
  headers: Record<string, string> = {},
) {
  const response = await handler(
    new Request('https://web.test/api/juegos/x', {
      method: 'POST',
      headers: {
        origin: 'https://web.test',
        'content-type': 'application/json',
        cookie: `otra=1; ${cookie}`,
        ...headers,
      },
      body: JSON.stringify(body),
    }),
    deps(),
  )
  const set = response.headers.get('set-cookie')
  if (set) cookie = set.split(';')[0]!
  return {
    status: response.status,
    set,
    body: response.status < 500 ? await response.json() : null,
  }
}
const start = (game: string, mode = 'libre') => call(handleGameStart, { game, mode })
const answer = (token: string, given: unknown, elapsed = 0) =>
  call(handleGameAnswer, { token, answer: given, elapsed })
const record = (): GameRecord => parseRecord(cookie, gameDay(now)) ?? emptyRecord(gameDay(now))

/** El mapa o el monstruo de una ronda: el navegador solo conoce su imagen. */
const mapOf = (round: { image: string }) =>
  MAPS.find((map) => gameImage('mapa', map.id) === round.image)!
const monsterOf = (round: { image: string }) =>
  MONSTERS.find((monster) => gameImage('pixeles', monster.gfxId) === round.image)!

/** Juega una partida entera acertándolo todo al momento. */
async function perfect(game: 'mapa' | 'monstruo', mode: string) {
  let { token, round } = (await start(game, mode)).body
  for (;;) {
    const right = game === 'mapa' ? [mapOf(round).x, mapOf(round).y] : monsterOf(round).name
    const { body } = await answer(token, right)
    if (!body.token) return body
    ;({ token, round } = body)
  }
}

describe('empezar una partida', () => {
  it('da la primera ronda y ninguna respuesta', async () => {
    const { status, body } = await start('mapa')
    expect(status).toBe(200)
    expect(Object.keys(body).sort()).toEqual(['round', 'token'])
    expect(Object.keys(body.round)).toEqual(['image'])
    const map = mapOf(body.round)
    expect(Buffer.from(body.token, 'base64url').toString('latin1')).not.toContain(String(map.id))
  })

  it('cuenta la partida libre al empezarla y la sexta del día ya no', async () => {
    for (let played = 1; played <= FREE_GAMES; played += 1) {
      expect((await start('mapa')).status).toBe(200)
      expect(record().used).toEqual({ mapa: played, monstruo: 0 })
    }
    const over = await start('mapa')
    expect(over.status).toBe(403)
    expect(over.body).toEqual({ error: 'limit' })
    // El otro juego lleva su propia cuenta, y el reto no gasta ninguna.
    expect((await start('monstruo')).status).toBe(200)
    expect((await start('mapa', 'reto')).status).toBe(200)
    expect(record().used).toEqual({ mapa: FREE_GAMES, monstruo: 1 })
  })

  it('al día siguiente vuelve a haber partidas', async () => {
    for (let played = 0; played < FREE_GAMES; played += 1) await start('mapa')
    now = new Date('2026-12-24T23:00:00Z')
    expect((await start('mapa')).status).toBe(200)
    expect(record()).toMatchObject({ day: '2026-12-25', used: { mapa: 1, monstruo: 0 } })
  })

  it('con Premium no hay límite, y solo se pregunta por él al llegar al límite', async () => {
    premium.mockResolvedValue(true)
    for (let played = 0; played < FREE_GAMES; played += 1) await start('mapa')
    expect(premium).not.toHaveBeenCalled()
    expect((await start('mapa')).status).toBe(200)
    expect(premium).toHaveBeenCalledOnce()
  })

  it('una cookie retocada no vale: cuenta como si no hubiera', async () => {
    for (let played = 0; played < FREE_GAMES; played += 1) await start('mapa')
    cookie = cookie.replace('.5.', '.0.')
    expect((await start('mapa')).status).toBe(200)
    expect(record().used.mapa).toBe(1)
  })

  it('rechaza otro origen, otro juego y un cuerpo que no es', async () => {
    expect(
      (
        await call(
          handleGameStart,
          { game: 'mapa', mode: 'libre' },
          { origin: 'https://otra.test' },
        )
      ).status,
    ).toBe(403)
    for (const body of [{}, { game: 'x', mode: 'libre' }, { game: 'mapa', mode: 'x' }, []]) {
      expect((await call(handleGameStart, body)).status).toBe(400)
    }
  })
})

describe('responder en «Adivina el mapa»', () => {
  it('puntúa por distancia, dice cuál era y da la ronda siguiente', async () => {
    const first = (await start('mapa')).body
    const map = mapOf(first.round)
    const { body } = await answer(first.token, [map.x + 6, map.y - 8])
    expect(body).toMatchObject({
      points: 635,
      total: 635,
      distance: 10,
      answer: { x: map.x, y: map.y, subArea: map.subArea, area: map.area },
    })
    const second = await answer(body.token, null)
    expect(second.body).toMatchObject({ points: 0, total: 635, distance: null })
    expect(mapOf(second.body.round)).toBeDefined()
  })

  it('una marca que no es una casilla no vale', async () => {
    const { token } = (await start('mapa')).body
    for (const given of ['x', [1], [1.5, 2], [1, 2, 3], [1, null], {}]) {
      expect((await answer(token, given)).status, JSON.stringify(given)).toBe(400)
    }
  })
})

describe('responder en «Adivina el monstruo»', () => {
  it('un fallo no gasta la ronda ni dice el nombre, y resta 50 al acertar', async () => {
    const { token, round } = (await start('monstruo')).body
    const monster = monsterOf(round)
    const miss = await answer(token, monster.name === 'Tofu' ? 'Jalató' : 'Tofu', 3)
    expect(miss.body).toEqual({ ok: false, token: expect.any(String) })
    const { body } = await answer(miss.body.token, monster.name.toUpperCase(), 15)
    expect(body).toMatchObject({
      ok: true,
      points: 550,
      total: 550,
      answer: {
        name: monster.name,
        boss: monster.boss,
        subArea: monster.subArea,
        image: gameImage('monstruo', monster.gfxId),
      },
    })
  })

  it('sin tiempo, la ronda vale 0 y dice cuál era', async () => {
    const { token, round } = (await start('monstruo')).body
    const { body } = await answer(token, null, 30)
    expect(body).toMatchObject({ ok: false, points: 0, answer: { name: monsterOf(round).name } })
    expect(body.token).toEqual(expect.any(String))
  })
})

describe('terminar', () => {
  it('la quinta respuesta cierra la partida y guarda la mejor', async () => {
    const end = await perfect('mapa', 'libre')
    expect(end).toMatchObject({ total: 5000 })
    expect(end.round).toBeUndefined()
    expect(record()).toMatchObject({ best: { mapa: 5000, monstruo: null }, daily: { mapa: null } })
    const { token } = (await start('mapa')).body
    let last = await answer(token, null)
    while (last.body.token) last = await answer(last.body.token, null)
    expect(last.body.total).toBe(0)
    expect(record().best.mapa).toBe(5000)
  })

  it('el reto se juega una vez al día y es el mismo para todos', async () => {
    const mine = (await start('monstruo', 'reto')).body.round
    cookie = ''
    expect((await start('monstruo', 'reto')).body.round).toEqual(mine)
    await perfect('monstruo', 'reto')
    expect(record()).toMatchObject({ daily: { monstruo: 5000 }, used: { monstruo: 0 } })
    const again = await start('monstruo', 'reto')
    expect(again.status).toBe(409)
    expect(again.body).toEqual({ error: 'played' })
    now = new Date('2026-12-25T12:00:00Z')
    expect((await start('monstruo', 'reto')).status).toBe(200)
  })

  it('un reto que termina pasada la medianoche no gasta el del día nuevo', async () => {
    let { token } = (await start('mapa', 'reto')).body
    now = new Date('2026-12-25T00:10:00Z')
    while (token) token = (await answer(token, null)).body.token
    expect(record().daily.mapa).toBeNull()
  })
})

describe('el token de la partida', () => {
  it('retocado, ajeno o de otro secreto no vale', async () => {
    const { token } = (await start('mapa')).body
    const broken = `${token.slice(0, -2)}${token.endsWith('AA') ? 'BB' : 'AA'}`
    for (const bad of [broken, '', 'x', 7]) {
      const { status, body } = await answer(bad as string, null)
      expect(status).toBe(400)
      expect(body).toEqual({ error: 'invalid' })
    }
  })
})

describe('la cookie', () => {
  it('la lee la página, dura 400 días y no lleva identificador', async () => {
    const { set } = await start('mapa')
    expect(set).toMatch(
      /^ta-juegos=2026-12-24\.1\.0\.-\.-\.-\.-\.[\w-]{43}; Path=\/; Max-Age=34560000; SameSite=Lax; Secure$/,
    )
  })
})
