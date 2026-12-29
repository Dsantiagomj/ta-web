// El camino de vuelta de los intercambios (DESIGN.md, Soul trades): a la lista del Ocre, de la que se
// salió con «Ver en grande» (src/components/board/return-way.ts).
import { createReturnWay, type ReturnWay } from '@/components/board/return-way'
import { TRADES_WAY_BACK_KEY } from '@/lib/browser-storage/board-keys'

import { TRADES_PATH } from './trades-url'
import type { View } from './view'

export type WayBack = ReturnWay & View

export const tradesWay = createReturnWay<WayBack>(TRADES_WAY_BACK_KEY, TRADES_PATH)
export const { save: saveWay, forget: forgetWay, useWay, saved } = tradesWay

/** En la página, apunta lo que se está viendo, para que el panel vuelva con ello. */
export function keepView(view: View) {
  const way = saved()
  if (way) saveWay({ ...way, ...view })
}
