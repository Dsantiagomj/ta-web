// Las reglas de los dos juegos: lo que duran y lo que puntúan. Sin dependencias: las usan el
// servidor, que pone los puntos, y las páginas, que llevan el reloj y el dibujo.

export const GAMES = ['mapa', 'monstruo'] as const
export type Game = (typeof GAMES)[number]

/** El reto del día, igual para todos, o una partida libre, al azar. */
export const MODES = ['reto', 'libre'] as const
export type Mode = (typeof MODES)[number]

export const ROUNDS = 5
export const ROUND_POINTS = 1000
/** Lo que dura una ronda, en segundos. */
export const ROUND_SECONDS: Record<Game, number> = { mapa: 90, monstruo: 30 }

/**
 * Lo que se perdona en el reto entre que el servidor enseña una ronda y el navegador la tiene
 * pintada. Pasado eso el reloj corre, también en la página, aunque la imagen no haya llegado.
 */
export const GRACE_SECONDS = 5

export type Cell = { x: number; y: number }

/** La distancia entre dos mapas, en línea recta y redondeada. */
export const mapDistance = (a: Cell, b: Cell) => Math.round(Math.hypot(a.x - b.x, a.y - b.y))

/** Los puntos de una marca a esa distancia; sin marca, ninguno. */
export const mapPoints = (distance: number | null) =>
  distance === null ? 0 : Math.round(ROUND_POINTS * Math.exp(-distance / 22))

const MISS_POINTS = 50
const LEAST_POINTS = 100

/** Los puntos de acertar un monstruo: menos cuanto más tarde y por cada nombre fallado. */
export function monsterPoints(seconds: number, misses: number): number {
  const byTime = ROUND_POINTS - (800 * seconds) / ROUND_SECONDS.monstruo
  return Math.max(LEAST_POINTS, Math.round(byTime / 10) * 10 - MISS_POINTS * misses)
}

/** Los cuadros por lado de cada paso del dibujo, del más borroso al más claro. */
export const PIXEL_STEPS = [5, 7, 9, 12, 16, 22, 32] as const

/** El paso del dibujo a esos segundos de ronda. */
export const pixelStep = (seconds: number) =>
  Math.min(
    PIXEL_STEPS.length - 1,
    Math.floor((seconds / ROUND_SECONDS.monstruo) * PIXEL_STEPS.length),
  )
