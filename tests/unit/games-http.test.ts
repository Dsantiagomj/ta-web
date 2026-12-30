import { describe, expect, it } from 'vitest'

import { handleGameAnswer, handleGameStart } from '@/lib/games/http'
import { gameImage } from '@/lib/games/images'
import { MAPS, MONSTERS } from '@/lib/games/pool'
import { openPlay, sealPlay } from '@/lib/games/token'

const env = { BETTER_AUTH_SECRET: 'x'.repeat(40), BETTER_AUTH_URL: 'https://web.test' }
const deps = { env, now: () => Date.parse('2026-12-24T12:00:00Z') }

// Las partidas libres, sin cuenta y sin base. El reto y la clasificación, que sí la usan, están en
// tests/integration/games-challenge.test.ts.

/** Una petición como la del navegador, con su Origin. */
async function call(
  handler: typeof handleGameStart,
  body: unknown,
  headers: Record<string, string> = {},
) {
  const response = await handler(
    new Request('https://web.test/api/juegos/x', {
      method: 'POST',
      headers: { origin: 'https://web.test', 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
    }),
    deps,
  )
  const text = await response.text()
  return {
    status: response.status,
    set: response.headers.get('set-cookie'),
    body: text ? JSON.parse(text) : null,
  }
}
const start = (game: string) => call(handleGameStart, { game })
const answer = (token: string, given: unknown, elapsed = 0) =>
  call(handleGameAnswer, { token, answer: given, elapsed })

/** El mapa o el monstruo de una ronda: el navegador solo conoce su imagen. */
const mapOf = (round: { image: string }) =>
  MAPS.find((map) => gameImage('mapa', map.id) === round.image)!
const monsterOf = (round: { image: string }) =>
  MONSTERS.find((monster) => gameImage('pixeles', monster.gfxId) === round.image)!

/** Juega una partida entera acertándolo todo al momento. */
async function perfect(game: 'mapa' | 'monstruo') {
  let { token, round } = (await start(game)).body
  for (;;) {
    const right = game === 'mapa' ? [mapOf(round).x, mapOf(round).y] : monsterOf(round).name
    const last = await answer(token, right)
    if (!last.body.token) return last
    ;({ token, round } = last.body)
  }
}

describe('empezar una partida', () => {
  it('da la primera ronda y ninguna respuesta', async () => {
    const { status, body } = await start('mapa')
    expect(status).toBe(200)
    expect(body).toEqual({
      token: expect.any(String),
      round: { image: expect.any(String) },
      day: '2026-12-24',
      at: 0,
      total: 0,
      elapsed: 0,
    })
    const map = mapOf(body.round)
    expect(Buffer.from(body.token, 'base64url').toString('latin1')).not.toContain(String(map.id))
  })

  it('las partidas libres no se acaban', async () => {
    for (let played = 0; played < 12; played += 1) {
      const { status, set } = await start('mapa')
      expect(status).toBe(200)
      expect(set).toBeNull()
    }
  })

  it('rechaza otro origen, otro juego y un cuerpo que no es', async () => {
    expect(
      (await call(handleGameStart, { game: 'mapa' }, { origin: 'https://otra.test' })).status,
    ).toBe(403)
    for (const body of [{}, { game: 'x' }, { game: 'mapa', mode: 'reto' }, []]) {
      expect((await call(handleGameStart, body)).status).toBe(400)
    }
  })
})

describe('responder en «Adivina el mapa»', () => {
  it('puntúa por distancia, dice cuál era y da la ronda siguiente', async () => {
    const first = (await start('mapa')).body
    const map = mapOf(first.round)
    // Hacia dentro del mundo: el servidor recorta al borde lo que se sale, y el mapa sale al azar.
    const inward = (value: number, by: number) => (value > 0 ? value - by : value + by)
    const { body } = await answer(first.token, [inward(map.x, 6), inward(map.y, 8)])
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
  it('la quinta respuesta cierra la partida, y no deja nada guardado', async () => {
    for (const game of ['mapa', 'monstruo'] as const) {
      const { body, set } = await perfect(game)
      expect(body).toMatchObject({ points: 1000, total: 5000 })
      expect(body.round).toBeUndefined()
      expect(set).toBeNull()
    }
  })
})

describe('el token de la partida', () => {
  it('uno del reto no vale en la partida libre: enseñaría la respuesta', async () => {
    const { token } = (await start('mapa')).body
    const play = openPlay(token, env.BETTER_AUTH_SECRET)!
    const daily = sealPlay({ ...play, mode: 'reto' }, env.BETTER_AUTH_SECRET)
    expect(await answer(daily, null)).toMatchObject({ status: 400, body: { error: 'invalid' } })
  })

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
