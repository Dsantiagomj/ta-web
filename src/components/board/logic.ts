// La lógica del tablero en el navegador, sin React ni red (tests/unit/board-logic.test.ts).
import { boardStrings as s } from './strings'
import type { BoardPerson, BoardPost, BoardTarget, PlaceLink } from './types'

const HOUR = 60 * 60_000
const DAY = 24 * HOUR

/** Cuánta gente falta, o por qué ya no se puede entrar. */
export function spotsText({ state, missing }: Pick<BoardPost, 'state' | 'missing'>): string {
  if (state === 'expired') return s.spots.expired
  if (state === 'full' || missing === 0) return s.spots.full
  return missing === 1 ? s.spots.one : s.spots.many(missing)
}

/** Cuánto le queda a un anuncio; uno caducado o completo no lo dice. */
export function leftText(post: Pick<BoardPost, 'state' | 'expiresAt'>, now: number): string | null {
  const left = Date.parse(post.expiresAt) - now
  if (post.state !== 'open' || left <= 0) return null
  if (left < HOUR) return s.left.hour
  if (left < DAY) return s.left.hours(Math.floor(left / HOUR))
  const days = Math.round(left / DAY)
  return days === 1 ? s.left.day : s.left.days(days)
}

/** «Pandawa · Niv. 200»; lo que no se sabe no sale. */
export const personText = ({ breed, level }: BoardPerson): string =>
  [breed, level && s.level(level)].filter(Boolean).join(' · ')

/** «Lin, Ocra 200», donde quién busca va en segundo lugar. */
export const authorText = ({ name, breed, level }: BoardPerson): string =>
  s.author(name, [breed, level].filter(Boolean).join(' '))

/** «Nebuloso, paso 9» o el nombre de la guía. */
export const placeText = (place: PlaceLink): string =>
  place.kind === 'step' ? s.stepOf(place.checklist, place.step) : place.name

/** «Mazmorra · Nebuloso, paso 9»: qué es lo que se busca y el primer paso que lo pide. */
export function targetText({ kind, places }: BoardTarget): string {
  const place = places.find((one) => one.kind === 'step') ?? places[0]
  return [s.kinds[kind], place && placeText(place)].filter(Boolean).join(' · ')
}

/** El archivo del jefe que basta para `px` píxeles en una pantalla de dos por uno. */
export function imageSrc(image: NonNullable<BoardTarget['image']>, px: number): string {
  return image.srcSet?.find(({ width }) => width >= px * 2)?.src ?? image.src
}
