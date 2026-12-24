// Lo que responden /api/juegos/partida y /api/juegos/respuesta (http.ts). Solo tipos: los lee también
// el navegador.
import type { Cell } from './rules'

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
