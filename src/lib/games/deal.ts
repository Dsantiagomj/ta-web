// Qué mapas o monstruos salen en una partida. Solo en el servidor: las páginas nunca saben las
// rondas que faltan.
import { createHash, randomInt } from 'node:crypto'

import { TORRE_TIME_ZONE } from '../content-date/time-zone'
import { ROUNDS } from './rules'

const DAY = new Intl.DateTimeFormat('en-CA', {
  timeZone: TORRE_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** El día de los juegos, `2026-12-24`: cambia a medianoche en Madrid, como el del propio Dofus. */
export const gameDay = (now: Date) => DAY.format(now)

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
