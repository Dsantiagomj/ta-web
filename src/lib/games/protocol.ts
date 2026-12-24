// Lo que responden las rutas de los juegos (http.ts). Solo tipos: los lee también el navegador.
import type { Cell, Game } from './rules'

/** Lo que se ve de una ronda antes de responder: la captura o el dibujo pixelado. */
export type Round = { image: string }

/** Una ronda que empieza, o el reto que sigue donde se dejó. */
export type GameStart = {
  token: string
  round: Round
  /** El día de la partida: el reto es el de ese día aunque ya haya pasado la medianoche. */
  day: string
  /** Cuántas rondas van y los puntos que suman. */
  at: number
  total: number
  /** Los segundos que la ronda ya lleva delante. */
  elapsed: number
}

/**
 * Con `token`, la partida sigue; sin él, era la última ronda. En una partida libre ya viene la ronda
 * siguiente; la del reto se pide aparte, porque su reloj empieza al enseñarla.
 */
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

/** Una línea de la clasificación: el personaje principal, nunca la cuenta. */
export type LadderRow = {
  place: number
  name: string
  server: string | null
  /** La cabeza de su clase. */
  head: string | null
  points: number
  /** Los retos con los que los hizo. */
  days: number
  mine?: true
}

export type Ladder = {
  /** El mes que cuenta, `2026-12`. */
  month: string
  games: Record<Game, LadderRow[]>
  /** Quien mira; `null` sin cuenta. */
  me: null | {
    /** Si tiene un personaje con clase: sin él no sale en la clasificación. */
    character: boolean
    /** El reto de hoy: las rondas contestadas y sus puntos; `null` sin empezar. */
    today: Record<Game, { round: number; points: number } | null>
  }
}
