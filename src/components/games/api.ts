// Las peticiones de una partida (src/lib/games/http.ts).
import type { GameStart, MapAnswer, MonsterAnswer, MonsterMiss } from '@/lib/games/protocol'
import type { Cell, Game, Mode } from '@/lib/games/rules'
import { apiFetch } from '@/lib/site/api-fetch'

/** Una partida que empieza o sigue, el reto de hoy ya jugado o el reto sin haber entrado. */
export type Started = ({ kind: 'ok' } & GameStart) | { kind: 'played' } | { kind: 'signin' }

/** El reto ya no va por esa ronda (siguió en otra pestaña) o la sesión se cerró: hay que retomarlo. */
export class MovedOn extends Error {}

const PATH = { libre: ['partida', 'respuesta'], reto: ['reto', 'reto/respuesta'] } as const

const post = <Answer>(path: string, json: unknown) =>
  apiFetch<Answer>(`/api/juegos/${path}`, {
    method: 'POST',
    json,
    signal: AbortSignal.timeout(15_000),
  })
const failed = (path: string, status: number) =>
  new Error(`/api/juegos/${path} respondió ${status}`)

/** Con el `token` de la última respuesta sigue el mismo reto; sin él, empieza o retoma el de hoy. */
export async function startGame(game: Game, mode: Mode, token?: string): Promise<Started> {
  const [path] = PATH[mode]
  const { ok, status, data } = await post<GameStart>(path, { game, token })
  if (ok && data) return { kind: 'ok', ...data }
  if (status === 409) return { kind: 'played' }
  if (status === 401) return { kind: 'signin' }
  throw failed(path, status)
}

/** De qué partida es una respuesta. */
type From = { mode: Mode; token: string }

async function send<Answer>({ mode, token }: From, answer: unknown, elapsed: number) {
  const [, path] = PATH[mode]
  const { ok, status, data } = await post<Answer>(path, { token, answer, elapsed })
  if (mode === 'reto' && (status === 409 || status === 401)) throw new MovedOn()
  if (!ok || !data) throw failed(path, status)
  return data
}

export const answerMap = (from: From, pin: Cell | null, elapsed: number) =>
  send<MapAnswer>(from, pin && [pin.x, pin.y], elapsed)

export const answerMonster = (from: From, name: string | null, elapsed: number) =>
  send<MonsterAnswer | MonsterMiss>(from, name, elapsed)

/** Los nombres que se sugieren; se piden una vez por página. */
let names: Promise<string[]> | undefined
export function monsterNames(): Promise<string[]> {
  names ??= apiFetch<string[]>('/api/juegos/nombres', { cache: 'default' }).then(
    ({ ok, status, data }) => {
      if (!ok || !data) throw failed('nombres', status)
      return data
    },
  )
  names.catch(() => {
    names = undefined
  })
  return names
}
