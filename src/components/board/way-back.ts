// El camino de vuelta del tablero (C1; DESIGN.md, Notice board): de qué paso o guía se salió con «Ver
// en grande» (return-way.ts).
import { BOARD_WAY_BACK_KEY } from '@/lib/browser-storage/keys'

import { BOARD_PATH, type BoardView } from './board-url'
import { createReturnWay, type ReturnWay } from './return-way'

export type WayBack = ReturnWay &
  Pick<BoardView, 'mine' | 'post' | 'form'> & {
    /** El sitio, como en la dirección del tablero: `step:<stepId>` o `guide:<slug>`. */
    place: string
    /** La altura del paso, que se desliza por su cuenta. */
    inner: number
  }

export const boardWay = createReturnWay<WayBack>(BOARD_WAY_BACK_KEY, BOARD_PATH, ['place'])
export const { save: saveWay, forget: forgetWay, has: hasWay, useWay, saved } = boardWay

/** En el tablero, apunta lo que se está viendo, para que el panel vuelva con ello. */
export function keepView({ mine, post, form, para }: BoardView) {
  const way = saved()
  if (!way) return
  // Un anuncio de otro sitio no cabe en el panel de este.
  const fits = mine || para === way.place
  saveWay({ ...way, mine, post: fits ? post : '', form: para === way.place && form })
}
