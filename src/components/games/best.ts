import { GAMES_KEY } from '@/lib/browser-storage/keys'
import {
  jsonText,
  localStore,
  readKey,
  writeKey,
  type StoredKey,
} from '@/lib/browser-storage/storage'
import type { Game } from '@/lib/games/rules'

type Best = Partial<Record<Game, number>>

const bestKey: StoredKey<Best> = {
  name: GAMES_KEY,
  parse: jsonText((raw) => (typeof raw === 'object' && raw !== null ? (raw as Best) : {})),
  text: JSON.stringify,
}

/** Los puntos de la mejor partida de este navegador, o `null` si aún no hay. */
export function bestOf(game: Game): number | null {
  const best = readKey(localStore(), bestKey)[game]
  return typeof best === 'number' ? best : null
}

/** Apunta una partida terminada, si es la mejor. */
export function noteGame(game: Game, total: number): void {
  if (total <= (bestOf(game) ?? -1)) return
  writeKey(localStore(), bestKey, { ...readKey(localStore(), bestKey), [game]: total })
}
