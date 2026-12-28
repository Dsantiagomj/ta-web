// Las almas que se ven marcadas ahora en la lista del Ocre. Las dice la isla de la página
// (src/components/checklist/souls-ui.ts) cada vez que pinta, y «Cambiar almas» las lee de aquí: así
// no baja otra vez el código que lee el progreso.
import type { Progress } from './store'

/** Lo justo para contar almas. */
export type OwnedSouls = Pick<Progress, 'souls' | 'soulCounts'>

let shown: OwnedSouls | null = null
const watching = new Set<() => void>()

/** `null`: la isla ya no está. */
export function showSouls(souls: OwnedSouls | null): void {
  if (souls === shown) return
  shown = souls
  watching.forEach((run) => run())
}

/** Lo que se ve, el mismo objeto mientras no cambie; `null` hasta que la isla pinta. */
export const shownSouls = () => shown

let cards = 0

/** La isla puso tarjetas nuevas en la lista (la vista por región, que llega aparte). */
export function soulCardsAdded(): void {
  cards += 1
  watching.forEach((run) => run())
}

/** Cambia cada vez que llegan tarjetas: quien escribe en ellas las repasa. */
export const soulCards = () => cards

export function onShownSouls(run: () => void): () => void {
  watching.add(run)
  return () => void watching.delete(run)
}
