// Qué mapas o monstruos salen en una partida. Solo en el servidor: las páginas nunca saben las
// rondas que faltan.
import { createHash, randomInt } from 'node:crypto'

import { ROUNDS } from './rules'

/**
 * Las rondas de una partida: cinco posiciones distintas de un catálogo de `size`. Con `seed` (el
 * reto: el juego y el día) salen siempre las mismas; sin él, al azar.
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
