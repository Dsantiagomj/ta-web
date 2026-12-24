// Lo que se ve de los intercambios, en el panel y en la página. Aparte de trades-url.ts para que el
// botón de la lista del Ocre no baje también cómo se lee y se escribe una dirección.

export type Tab = 'people' | 'mine' | 'souls'
export type View = {
  tab: Tab
  /** El alma de la que se busca gente; 0, ninguna. */
  soul: number
  /** El cambio abierto, o el que se contesta con `counter`. */
  trade: string
  counter: boolean
  /** El personaje a quien se le arma una oferta. */
  person: string
}

export const LIST: View = { tab: 'people', soul: 0, trade: '', counter: false, person: '' }
