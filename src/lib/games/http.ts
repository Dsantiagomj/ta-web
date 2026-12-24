// Las dos peticiones de los juegos: empezar una partida y responder a una ronda. El servidor elige
// las rondas y pone los puntos, sin guardar nada: la partida va en un token cifrado (token.ts) y lo
// que el navegador recuerda, en una cookie firmada (record.ts).
import { readJsonBody } from '../http/json'
import { originIsOurs } from '../http/origin'
import { reply } from '../http/reply'
import { memberAuthOptions } from '../members/auth'
import { getViewer } from '../members/viewer'
import { dealRounds, gameDay } from './deal'
import { clampCell } from './geometry'
import { gameImage } from './images'
import { foldName } from './names'
import { MAPS, MONSTERS } from './pool'
import { emptyRecord, parseRecord, RECORD_COOKIE, recordText, signedRecord } from './record'
import type { GameRecord } from './record'
import { FREE_GAMES, GAMES, mapDistance, mapPoints, MODES, monsterPoints } from './rules'
import { ROUND_SECONDS, type Cell, type Game, type Mode } from './rules'
import { isSigned, openPlay, sealPlay, signText, type Play } from './token'

/** El máximo que guardan los navegadores (400 días). */
const RECORD_MAX_AGE_SECONDS = 400 * 24 * 60 * 60
const MAX_BODY_BYTES = 4096

/** Lo que se ve de una ronda antes de responder: la captura o el dibujo pixelado. */
export type Round = { image: string }
export type GameStart = { token: string; round: Round }

/** Con `token` y `round`, la partida sigue; sin ellos, era la última ronda. */
type Next = { points: number; total: number; token?: string; round?: Round }
export type MapAnswer = Next & {
  /** `null` si se acabó el tiempo sin marca. */
  distance: number | null
  answer: Cell & { subArea: string; area: string }
}
export type MonsterAnswer = Next & {
  ok: boolean
  answer: { name: string; boss: boolean; subArea: string; image: string }
}
/** Un nombre que no era: la ronda sigue. */
export type MonsterMiss = { ok: false; token: string }

export type GameDeps = {
  env?: Record<string, string | undefined>
  now?: Date
  isPremium?: (headers: Headers) => Promise<boolean>
}

const isPremiumViewer = async (headers: Headers) => {
  const viewer = await getViewer(headers)
  return viewer.signedIn && viewer.premium
}

const invalid = () => reply(400, { error: 'invalid' })
const isGame = (value: unknown): value is Game => GAMES.includes(value as Game)
const isMode = (value: unknown): value is Mode => MODES.includes(value as Mode)

/** El cuerpo de una petición nuestra y el secreto, o la respuesta de error. */
async function open(request: Request, env: NonNullable<GameDeps['env']>, keys: string[]) {
  if (!originIsOurs(request, env)) return reply(403, { error: 'origin' })
  const body = await readJsonBody(request, { maxBytes: MAX_BODY_BYTES, keys, error: 'invalid' })
  if (body instanceof Response) return body
  const { secret } = memberAuthOptions(env)
  if (!secret) throw new Error('Sin BETTER_AUTH_SECRET no hay juegos')
  return { body, secret }
}

function recordOf(request: Request, secret: string, today: string): GameRecord {
  const cookies = request.headers.get('cookie') ?? ''
  const signed = signedRecord(cookies)
  const ours = signed && isSigned(signed.text, signed.signature, secret)
  return (ours && parseRecord(cookies, today)) || emptyRecord(today)
}

function recordCookie(record: GameRecord, secret: string, request: Request, env: GameDeps['env']) {
  const text = recordText(record)
  const { baseURL } = memberAuthOptions(env!)
  // Igual que la cookie de sesión: Secure con un origen https.
  const secure = (baseURL ?? request.url).startsWith('https:') ? '; Secure' : ''
  return {
    'Set-Cookie': `${RECORD_COOKIE}=${text}.${signText(text, secret)}; Path=/; Max-Age=${RECORD_MAX_AGE_SECONDS}; SameSite=Lax${secure}`,
  }
}

const roundOf = ({ game, rounds, at }: Play): Round => ({
  image:
    game === 'mapa'
      ? gameImage('mapa', MAPS[rounds[at]!]!.id)
      : gameImage('pixeles', MONSTERS[rounds[at]!]!.gfxId),
})

/** POST /api/juegos/partida: `{ game, mode }`. 403 `limit` sin partidas libres, 409 `played` con el reto ya jugado. */
export async function handleGameStart(request: Request, deps: GameDeps = {}): Promise<Response> {
  const { env = process.env, now = new Date(), isPremium = isPremiumViewer } = deps
  const opened = await open(request, env, ['game', 'mode'])
  if (opened instanceof Response) return opened
  const { secret } = opened
  const { game, mode } = opened.body
  if (!isGame(game) || !isMode(mode)) return invalid()

  const day = gameDay(now)
  const record = recordOf(request, secret, day)
  if (mode === 'reto' && record.daily[game] !== null) return reply(409, { error: 'played' })
  // Premium solo se mira al llegar al límite: hasta ahí, una partida no toca la base de datos.
  if (mode === 'libre' && record.used[game] >= FREE_GAMES && !(await isPremium(request.headers))) {
    return reply(403, { error: 'limit' })
  }

  const size = game === 'mapa' ? MAPS.length : MONSTERS.length
  const rounds = dealRounds(size, mode === 'reto' ? `${game}:${day}` : undefined)
  const play: Play = { game, mode, day, rounds, at: 0, total: 0, misses: 0 }
  const body: GameStart = { token: sealPlay(play, secret), round: roundOf(play) }
  if (mode === 'reto') return reply(200, body)
  const used = { ...record.used, [game]: record.used[game] + 1 }
  return reply(200, body, recordCookie({ ...record, used }, secret, request, env))
}

const isCell = (value: unknown): value is [number, number] =>
  Array.isArray(value) && value.length === 2 && value.every(Number.isInteger)

/**
 * POST /api/juegos/respuesta: `{ token, answer, elapsed }`. `answer` es la casilla `[x, y]` o el
 * nombre del monstruo; `null` si se acabó el tiempo. `elapsed`, los segundos de la ronda, los dice
 * el navegador, que es quien sabe cuándo se vio la imagen.
 */
export async function handleGameAnswer(request: Request, deps: GameDeps = {}): Promise<Response> {
  const { env = process.env, now = new Date() } = deps
  const opened = await open(request, env, ['token', 'answer', 'elapsed'])
  if (opened instanceof Response) return opened
  const { secret } = opened
  const { answer, elapsed } = opened.body
  const play = openPlay(opened.body.token, secret)
  if (!play || typeof elapsed !== 'number' || !Number.isFinite(elapsed)) return invalid()

  let points: number
  let shown: Pick<MapAnswer, 'distance' | 'answer'> | Pick<MonsterAnswer, 'ok' | 'answer'>
  if (play.game === 'mapa') {
    if (answer !== null && !isCell(answer)) return invalid()
    const { x, y, subArea, area } = MAPS[play.rounds[play.at]!]!
    const distance = answer && mapDistance(clampCell({ x: answer[0], y: answer[1] }), { x, y })
    points = mapPoints(distance)
    shown = { distance, answer: { x, y, subArea, area } }
  } else {
    if (answer !== null && typeof answer !== 'string') return invalid()
    const { gfxId, name, boss, subArea } = MONSTERS[play.rounds[play.at]!]!
    const ok = answer !== null && foldName(answer) === foldName(name)
    if (answer !== null && !ok) {
      const miss: MonsterMiss = {
        ok: false,
        token: sealPlay({ ...play, misses: play.misses + 1 }, secret),
      }
      return reply(200, miss)
    }
    const seconds = Math.max(0, Math.min(ROUND_SECONDS.monstruo, elapsed))
    points = ok ? monsterPoints(seconds, play.misses) : 0
    shown = { ok, answer: { name, boss, subArea, image: gameImage('monstruo', gfxId) } }
  }

  const total = play.total + points
  const next: Play = { ...play, at: play.at + 1, total, misses: 0 }
  if (next.at < play.rounds.length) {
    return reply(200, {
      points,
      total,
      ...shown,
      token: sealPlay(next, secret),
      round: roundOf(next),
    })
  }

  const day = gameDay(now)
  const record = recordOf(request, secret, day)
  const best = { ...record.best, [play.game]: Math.max(total, record.best[play.game] ?? 0) }
  // El reto cuenta para el día en que se empezó: si ya es otro, el de hoy sigue sin jugar.
  const daily =
    play.mode === 'reto' && play.day === day
      ? { ...record.daily, [play.game]: total }
      : record.daily
  const cookie = recordCookie({ ...record, best, daily }, secret, request, env)
  return reply(200, { points, total, ...shown }, cookie)
}
