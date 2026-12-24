// Qué mapas o monstruos salen en una partida. Solo en el servidor: las páginas nunca saben las
// rondas que faltan.
import { createHash, createHmac, randomInt } from 'node:crypto'

import { type Game, ROUNDS } from './rules'

/** De dónde salen las rondas del reto de un día. Lleva el secreto: este código es público. */
export const challengeSeed = (secret: string, game: Game, day: string) =>
  createHmac('sha256', secret).update(`ta-juegos:reto:${game}:${day}`).digest('hex')

/**
 * Las rondas de una partida: cinco posiciones distintas de un catálogo de `size`. Con `seed`
 * (el reto) salen siempre las mismas; sin él, al azar.
 */
export function dealRounds(size: number, seed?: string): number[] {
  if (size < ROUNDS) throw new Error(`Un catálogo de ${size} no da para ${ROUNDS} rondas`)
  const rounds = new Set<number>()
  for (let turn = 0; rounds.size < ROUNDS; turn += 1) {
    rounds.add(
      seed === undefined
        ? randomInt(size)
        : createHash('sha256').update(`${seed}:${turn}`).digest().readUInt32BE() % size,
    )
  }
  return [...rounds]
}
