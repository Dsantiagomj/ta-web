// Las peticiones de los juegos. El servidor elige las rondas y pone los puntos. La partida libre la
// juega cualquiera y no se guarda: va en un token cifrado (token.ts). El reto del día pide cuenta,
// tiene sus propias rutas y se guarda en la base (challenge.ts), que es lo que puntúa en la
// clasificación (ladder.ts).
import { readJsonBody } from '../http/json'
import { originIsOurs } from '../http/origin'
import { reply } from '../http/reply'
import { memberAuthOptions } from '../members/auth'
import { membersMode } from '../members/flags'
import { replyToFailure } from '../members/gone'
import { memberRoute, type RouteDeps } from '../members/route'
import { memberDb } from '../members/viewer'
import { answerRound, CHALLENGE_LIMIT, showRound } from './challenge'
import { gameDay } from './day'
import { challengeSeed, dealRounds } from './deal'
import { clampCell } from './geometry'
import { gameImage } from './images'
import { readLadder } from './ladder'
import { foldName } from './names'
import { MAPS, MONSTERS } from './pool'
import type { GameStart, MapAnswer, MonsterAnswer, MonsterMiss, Round } from './protocol'
import { GAMES, GRACE_SECONDS, mapDistance, mapPoints, monsterPoints, ROUND_SECONDS } from './rules'
import type { Game, Mode } from './rules'
import { openPlay, sealPlay, type Play } from './token'

const MAX_BODY_BYTES = 4096
/** Lo que puede tardar en llegar una respuesta que salió a tiempo. */
const TRAVEL_SECONDS = 5
/** Un minuto en la CDN y nada en el navegador, como los comentarios. */
const PUBLIC_LADDER = 'public, max-age=0, s-maxage=60'

const ANSWER_KEYS = ['token', 'answer', 'elapsed']
const CHALLENGE = { origin: true, limit: CHALLENGE_LIMIT }

const invalid = () => reply(400, { error: 'invalid' })
const isGame = (value: unknown): value is Game => GAMES.includes(value as Game)

function secretOf(env: Record<string, string | undefined>): string {
  const { secret } = memberAuthOptions(env)
  if (!secret) throw new Error('Sin BETTER_AUTH_SECRET no hay juegos')
  return secret
}

/** El cuerpo de una petición sin cuenta y el secreto, o la respuesta de error. */
async function open(request: Request, { env = process.env }: RouteDeps, keys: string[]) {
  if (!originIsOurs(request, env)) return reply(403, { error: 'origin' })
  const body = await readJsonBody(request, { maxBytes: MAX_BODY_BYTES, keys, error: 'invalid' })
  return body instanceof Response ? body : { body, secret: secretOf(env) }
}

const roundOf = ({ game, rounds, at }: Play): Round => ({
  image:
    game === 'mapa'
      ? gameImage('mapa', MAPS[rounds[at]!]!.id)
      : gameImage('pixeles', MONSTERS[rounds[at]!]!.gfxId),
})

const startOf = (play: Play, secret: string, elapsed = 0): GameStart => ({
  token: sealPlay(play, secret),
  round: roundOf(play),
  day: play.day,
  at: play.at,
  total: play.total,
  elapsed,
})

const deal = (game: Game, seed?: string) =>
  dealRounds(game === 'mapa' ? MAPS.length : MONSTERS.length, seed)

/** POST /api/juegos/partida: `{ game }` empieza una partida libre, con las rondas al azar. */
export async function handleGameStart(request: Request, deps: RouteDeps = {}): Promise<Response> {
  const opened = await open(request, deps, ['game'])
  if (opened instanceof Response) return opened
  const { game } = opened.body
  if (!isGame(game)) return invalid()
  const day = gameDay(new Date((deps.now ?? Date.now)()))
  const play: Play = { game, mode: 'libre', day, rounds: deal(game), at: 0, total: 0, misses: 0 }
  return reply(200, startOf(play, opened.secret))
}

/**
 * POST /api/juegos/reto: `{ game }` enseña la ronda que toca en el reto de hoy; con el `token` de la
 * respuesta anterior sigue el mismo aunque haya pasado la medianoche. Ya jugado, un 409 `played`.
 */
export function handleChallenge(request: Request, deps: RouteDeps = {}): Promise<Response> {
  return memberRoute(request, deps, CHALLENGE, async ({ db, memberId, now, env }) => {
    const body = await readJsonBody(request, { maxBytes: MAX_BODY_BYTES, keys: ['game', 'token'] })
    if (body instanceof Response) return body
    const { game, token } = body
    if (!isGame(game)) return invalid()
    const secret = secretOf(env)
    const before = token === undefined ? undefined : openPlay(token, secret)
    if (before === null || (before && (before.mode !== 'reto' || before.game !== game))) {
      return invalid()
    }
    const turn = await showRound(db, { memberId, game, day: before?.day }, new Date(now))
    if (!turn) return reply(409, { error: 'played' })
    const { day, round: at, points: total, misses } = turn
    const rounds = deal(game, challengeSeed(secret, game, day))
    const elapsed = Math.min(ROUND_SECONDS[game], (now - turn.shownAt.getTime()) / 1000)
    const play: Play = { game, mode: 'reto', day, rounds, at, total, misses }
    return reply(200, startOf(play, secret, Math.max(0, elapsed)))
  })
}

const isCell = (value: unknown): value is [number, number] =>
  Array.isArray(value) && value.length === 2 && value.every(Number.isInteger)

type Shown = Pick<MapAnswer, 'distance' | 'answer'> | Pick<MonsterAnswer, 'ok' | 'answer'>
type Graded = { miss: true } | { miss?: undefined; points: number; shown: Shown }

/**
 * Cómo se puntúa una respuesta, o `null` si no lo es. Se llama con los fallos de la ronda y los
 * segundos que lleva: los del navegador, o los del servidor si son más.
 */
function graderOf(
  { game, rounds, at }: Play,
  answer: unknown,
): ((misses: number, seconds: number) => Graded) | null {
  if (game === 'mapa') {
    if (answer !== null && !isCell(answer)) return null
    const { x, y, subArea, area } = MAPS[rounds[at]!]!
    const distance = answer && mapDistance(clampCell({ x: answer[0], y: answer[1] }), { x, y })
    return () => ({
      points: mapPoints(distance),
      shown: { distance, answer: { x, y, subArea, area } },
    })
  }
  if (answer !== null && typeof answer !== 'string') return null
  const { gfxId, name, boss, subArea } = MONSTERS[rounds[at]!]!
  const ok = answer !== null && foldName(answer) === foldName(name)
  if (answer !== null && !ok) return () => ({ miss: true })
  return (misses, seconds) => ({
    points: ok ? monsterPoints(Math.max(0, Math.min(ROUND_SECONDS.monstruo, seconds)), misses) : 0,
    shown: { ok, answer: { name, boss, subArea, image: gameImage('monstruo', gfxId) } },
  })
}

/** Lo que trae una respuesta, o `null` si algo no es lo que tiene que ser. */
function answerOf(body: Record<string, unknown>, mode: Mode, secret: string) {
  const { token, answer, elapsed } = body
  const play = openPlay(token, secret)
  // Un token del reto no vale en la partida libre: enseñaría la respuesta sin gastar la ronda.
  if (play?.mode !== mode || typeof elapsed !== 'number' || !Number.isFinite(elapsed)) return null
  const grade = graderOf(play, answer)
  return grade && { play, grade, elapsed }
}

function respond(play: Play, graded: Graded, total: number, secret: string): Response {
  if (graded.miss) {
    const token = sealPlay({ ...play, misses: play.misses + 1 }, secret)
    return reply(200, { ok: false, token } satisfies MonsterMiss)
  }
  const { points, shown } = graded
  const next: Play = { ...play, at: play.at + 1, total, misses: 0 }
  const more = next.at < play.rounds.length && {
    token: sealPlay(next, secret),
    ...(play.mode === 'libre' && { round: roundOf(next) }),
  }
  return reply(200, { points, total, ...shown, ...more })
}

/**
 * POST /api/juegos/respuesta: `{ token, answer, elapsed }` en una partida libre. `answer` es la
 * casilla `[x, y]` o el nombre del monstruo; `null` si se acabó el tiempo. `elapsed`, los segundos de
 * la ronda, los dice el navegador, que es quien sabe cuándo se vio la imagen.
 */
export async function handleGameAnswer(request: Request, deps: RouteDeps = {}): Promise<Response> {
  const opened = await open(request, deps, ANSWER_KEYS)
  if (opened instanceof Response) return opened
  const answer = answerOf(opened.body, 'libre', opened.secret)
  if (!answer) return invalid()
  const { play, grade, elapsed } = answer
  const graded = grade(play.misses, elapsed)
  const total = graded.miss ? play.total : play.total + graded.points
  return respond(play, graded, total, opened.secret)
}

/**
 * POST /api/juegos/reto/respuesta: lo mismo en el reto del día. Los segundos no pueden ser menos de
 * los que contó el servidor, y una respuesta que llega con la ronda acabada cierra la ronda sin
 * puntos, sea la que sea. Si el reto ya no va por esa ronda, un 409 `stale`.
 */
export function handleChallengeAnswer(request: Request, deps: RouteDeps = {}): Promise<Response> {
  return memberRoute(request, deps, CHALLENGE, async ({ db, memberId, now, env }) => {
    const body = await readJsonBody(request, { maxBytes: MAX_BODY_BYTES, keys: ANSWER_KEYS })
    if (body instanceof Response) return body
    const secret = secretOf(env)
    const answer = answerOf(body, 'reto', secret)
    if (!answer) return invalid()
    const { play, grade, elapsed } = answer
    const key = { memberId, game: play.game, day: play.day, round: play.at }
    const last = ROUND_SECONDS[play.game] + GRACE_SECONDS + TRAVEL_SECONDS
    const answered = await answerRound(db, key, new Date(now), (misses, waited) =>
      (waited > last ? graderOf(play, null)! : grade)(
        misses,
        Math.max(elapsed, waited - GRACE_SECONDS),
      ),
    )
    if (!answered) return reply(409, { error: 'stale' })
    return respond(play, answered.graded, answered.points, secret)
  })
}

/** GET /api/juegos/clasificacion: la del mes, igual para todos. */
export async function handleLadder(request: Request, deps: RouteDeps = {}): Promise<Response> {
  if (membersMode(deps.env ?? process.env) !== 'on') return reply(404)
  try {
    const now = new Date((deps.now ?? Date.now)())
    const ladder = await readLadder(deps.db ?? (await memberDb()), null, now)
    return reply(200, ladder, { 'Cache-Control': PUBLIC_LADDER })
  } catch (error) {
    return replyToFailure(error, reply, request, deps)
  }
}

/** GET /api/juegos/clasificacion/miembro: con el puesto y el reto de hoy de quien ha entrado. */
export const handleMemberLadder = (request: Request, deps: RouteDeps = {}): Promise<Response> =>
  memberRoute(request, deps, {}, async ({ db, memberId, now }) =>
    reply(200, await readLadder(db, memberId, new Date(now))),
  )
