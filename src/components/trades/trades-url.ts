// Lo que enseña la página de los intercambios va en su dirección, para volver a ello y llegar desde la
// lista del Ocre. El panel guarda lo mismo mientras está abierto.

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

export const TRADES_PATH = '/intercambios'
export const LIST: View = { tab: 'people', soul: 0, trade: '', counter: false, person: '' }

const TAB_OF = { mios: 'mine', almas: 'souls' } as const
// Van en la ruta de una petición: nada que la lleve a otro sitio.
const ID = /^[\w-]{1,64}$/

const idOf = (value: string | null) => (value && ID.test(value) ? value : '')

export function viewOf(params: Pick<URLSearchParams, 'get'>): View {
  const asked = params.get('ver') ?? ''
  const tab = asked === 'mios' || asked === 'almas' ? TAB_OF[asked] : 'people'
  const soul = Number(params.get('alma') ?? 0)
  const trade = idOf(params.get('cambio'))
  return {
    tab,
    soul: tab === 'people' && Number.isInteger(soul) && soul > 0 ? soul : 0,
    trade,
    counter: trade !== '' && params.get('contra') === '1',
    person: trade ? '' : idOf(params.get('con')),
  }
}

export function tradesHref({ tab, soul, trade, counter, person }: Partial<View>): string {
  const params = new URLSearchParams({
    ...(tab === 'mine' && { ver: 'mios' }),
    ...(tab === 'souls' && { ver: 'almas' }),
    ...((tab ?? 'people') === 'people' && soul && { alma: String(soul) }),
    ...(trade ? { cambio: trade, ...(counter && { contra: '1' }) } : person && { con: person }),
  })
  return params.size > 0 ? `${TRADES_PATH}?${params}` : TRADES_PATH
}

/** Lo que hay encima o al lado de la lista: distingue una cosa abierta de otra. */
export const detailOf = ({ trade, counter, person }: View): string =>
  trade ? `${trade}${counter ? ':contra' : ''}` : person
