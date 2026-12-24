// Las dos peticiones de una partida (src/lib/games/http.ts).
import type { GameStart, MapAnswer, MonsterAnswer, MonsterMiss } from '@/lib/games/protocol'
import type { Cell, Game, Mode } from '@/lib/games/rules'

/** Una partida que empieza, o por qué no: sin partidas libres o con el reto ya jugado. */
export type Started = ({ kind: 'ok' } & GameStart) | { kind: 'limit' } | { kind: 'played' }

async function post(path: string, body: unknown): Promise<Response> {
  return fetch(`/api/juegos/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    credentials: 'same-origin',
    signal: AbortSignal.timeout(15_000),
  })
}

export async function startGame(game: Game, mode: Mode): Promise<Started> {
  const response = await post('partida', { game, mode })
  if (response.ok) return { kind: 'ok', ...((await response.json()) as GameStart) }
  if (response.status === 409) return { kind: 'played' }
  const { error } = (await response.json()) as { error?: string }
  if (error === 'limit') return { kind: 'limit' }
  throw new Error(`/api/juegos/partida respondió ${response.status}`)
}

async function send<Answer>(token: string, answer: unknown, elapsed: number): Promise<Answer> {
  const response = await post('respuesta', { token, answer, elapsed })
  if (!response.ok) throw new Error(`/api/juegos/respuesta respondió ${response.status}`)
  return (await response.json()) as Answer
}

export const answerMap = (token: string, pin: Cell | null, elapsed: number) =>
  send<MapAnswer>(token, pin && [pin.x, pin.y], elapsed)

export const answerMonster = (token: string, name: string | null, elapsed: number) =>
  send<MonsterAnswer | MonsterMiss>(token, name, elapsed)

/** Los nombres que se sugieren; se piden una vez por página. */
let names: Promise<string[]> | undefined
export function monsterNames(): Promise<string[]> {
  names ??= fetch('/api/juegos/nombres').then((response) => {
    if (!response.ok) throw new Error(`/api/juegos/nombres respondió ${response.status}`)
    return response.json() as Promise<string[]>
  })
  names.catch(() => {
    names = undefined
  })
  return names
}
