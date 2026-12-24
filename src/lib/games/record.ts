// Lo que el navegador recuerda de los juegos, en la cookie `ta-juegos`: el día, los puntos del
// reto de hoy y la mejor partida. Sin cuentas ni identificadores: la firma el servidor para que no
// se retoque (http.ts) y la leen las páginas, que son estáticas, para saber si el reto ya se jugó.
// Borrarla empieza de cero, y no se pretende más: no hay clasificación.
import { GAMES, type Game } from './rules'

export const RECORD_COOKIE = 'ta-juegos'

export type GameRecord = {
  day: string
  /** Los puntos del reto de hoy; `null` sin jugar. */
  daily: Record<Game, number | null>
  best: Record<Game, number | null>
}

export const emptyRecord = (day: string): GameRecord => ({
  day,
  daily: { mapa: null, monstruo: null },
  best: { mapa: null, monstruo: null },
})

/** `día.reto.reto.mejor.mejor`, en el orden de GAMES; `-` es sin jugar. */
export const recordText = ({ day, daily, best }: GameRecord) =>
  [day, ...[daily, best].flatMap((points) => GAMES.map((game) => points[game] ?? '-'))].join('.')

const COOKIE = new RegExp(
  `(?:^|; *)${RECORD_COOKIE}=((\\d{4}-\\d\\d-\\d\\d)\\.(\\d+|-)\\.(\\d+|-)\\.(\\d+|-)\\.(\\d+|-))\\.([\\w-]+)(?:;|$)`,
)

/** Lo firmado de la cookie y su firma, sin comprobarla. */
export function signedRecord(cookies: string): { text: string; signature: string } | null {
  const found = COOKIE.exec(cookies)
  return found && { text: found[1]!, signature: found[7]! }
}

/** Lo que dice la cookie, visto hoy: de otro día solo queda la mejor partida. */
export function parseRecord(cookies: string, today: string): GameRecord | null {
  const found = COOKIE.exec(cookies)
  if (!found) return null
  const points = (at: number) => (found[at] === '-' ? null : Number(found[at]))
  const fresh = found[2] === today
  return {
    ...emptyRecord(today),
    ...(fresh && { daily: { mapa: points(3), monstruo: points(4) } }),
    best: { mapa: points(5), monstruo: points(6) },
  }
}
